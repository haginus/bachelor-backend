import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { captureException } from "@sentry/nestjs";
import { DataSource, EntityManager, IsNull, Not } from "typeorm";
import type { User as IdentityUser } from "@fmi-identity/sdk/node";
import { User } from "../users/entities/user.entity";
import { IdentityClientService } from "./identity-client.service";
import { createDomainSyncResult, DomainSyncResult, IdentityDataService, UserSyncResult } from "./identity-data.service";
import { IdentityLockService } from "./identity-lock.service";

const PAGE_SIZE = 100;

/** A full synchronization does not disable more than this share of the linked users. */
const MAX_DISABLED_SHARE = 0.2;
const MIN_DISABLED_LIMIT = 10;

export interface SyncSummary extends DomainSyncResult {
  users: Record<UserSyncResult['action'] | 'disabled', number>;
  errors: { identityId: string; message: string; }[];
}

class DryRunRollback extends Error {}

/** Copies the current data from FMI Identity */
@Injectable()
export class IdentitySyncService {

  constructor(
    private readonly dataSource: DataSource,
    private readonly client: IdentityClientService,
    private readonly data: IdentityDataService,
    private readonly lock: IdentityLockService,
  ) {}

  private readonly logger = new Logger(IdentitySyncService.name);

  /** Catches what webhooks do not announce, such as study group changes, and the ones that were missed. */
  @Cron('0 3 * * *', { timeZone: 'Europe/Bucharest', waitForCompletion: true })
  async syncOnSchedule() {
    if(!this.client.isConfigured) return;
    try {
      const summary = await this.syncAll();
      this.logger.log(`Synchronized with FMI Identity: ${JSON.stringify({ ...summary, errors: summary.errors.length })}`);
      summary.errors.forEach(({ identityId, message }) => this.logger.warn(`FMI Identity user ${identityId}: ${message}`));
    } catch(error) {
      this.logger.error('The synchronization with FMI Identity failed.', error instanceof Error ? error.stack : error);
      captureException(error);
    }
  }

  async syncDomains(): Promise<void> {
    await this.lock.run(() => this.dataSource.transaction(manager => this.syncDomainsWith(manager)));
  }

  /** Reads a user again and saves their current data. Users that were deleted are disabled. */
  async syncUser(identityId: string): Promise<void> {
    await this.lock.run(async () => {
      const user = await this.client.getUser(identityId);
      await this.dataSource.transaction(async manager => {
        if(user) {
          await this.saveUser(user, manager);
        } else {
          await this.data.disableUser(identityId, manager);
        }
      });
    });
  }

  /**
   * Saves the user that is signing in and grants them their FMI Identity roles.
   * Returns their local ID, or null if the account is gone.
   */
  async syncSignedInUser(signedInUser: IdentityUser): Promise<number | null> {
    return this.lock.run(async () => {
      // What was received at sign-in is enough to let the user in if the rest cannot be read
      const user = await this.client.getUser(signedInUser.id).catch(error => {
        this.logger.warn(`The details of FMI Identity user ${signedInUser.id} could not be read: ${getMessage(error)}`);
        captureException(error);
        return signedInUser;
      });
      return this.dataSource.transaction(async manager => {
        if(!user) {
          await this.data.disableUser(signedInUser.id, manager);
          return null;
        }
        const result = await this.saveUser(user, manager, true);
        return result?.userId ?? null;
      });
    });
  }

  /** Synchronizes everything. A dry run returns the same summary, without keeping the changes. */
  async syncAll({ dryRun = false } = {}): Promise<SyncSummary> {
    if(!dryRun) {
      return this.runFullSync(this.dataSource.manager, callback => this.lock.run(callback));
    }
    let summary: SyncSummary;
    return this.lock.run(() => this.dataSource.transaction(async manager => {
      summary = await this.runFullSync(manager, callback => callback());
      throw new DryRunRollback();
    })).catch(error => {
      if(error instanceof DryRunRollback) return summary;
      throw error;
    });
  }

  /** The lock is released between pages, so that webhooks and users signing in do not have to wait. */
  private async runFullSync(manager: EntityManager, withLock: <T>(callback: () => Promise<T>) => Promise<T>): Promise<SyncSummary> {
    const summary: SyncSummary = {
      ...createDomainSyncResult(),
      users: { created: 0, linked: 0, updated: 0, unchanged: 0, disabled: 0 },
      errors: [],
    };
    await withLock(async () => {
      Object.assign(summary, await manager.transaction(manager => this.syncDomainsWith(manager)));
    });
    const seenIds = new Set<string>();
    for(let offset = 0, count = Infinity; offset < count; offset += PAGE_SIZE) {
      await withLock(async () => {
        const page = await this.client.getUsers(PAGE_SIZE, offset);
        count = page.count;
        for(const user of page.data) {
          if(seenIds.has(user.id)) continue;
          seenIds.add(user.id);
          try {
            const result = await manager.transaction(manager => this.saveUser(user, manager));
            if(result) summary.users[result.action]++;
          } catch(error) {
            // One user should not prevent the others from being saved
            summary.errors.push({ identityId: user.id, message: getMessage(error) });
          }
        }
      });
    }
    await this.disableMissingUsers(seenIds, summary, manager, withLock);
    return summary;
  }

  /** The list may change while it is being read, so each missing user is checked before being disabled. */
  private async disableMissingUsers(
    seenIds: Set<string>,
    summary: SyncSummary,
    manager: EntityManager,
    withLock: <T>(callback: () => Promise<T>) => Promise<T>,
  ) {
    const linkedUsers = await manager.find(User, {
      select: { id: true, identityId: true },
      where: { identityId: Not(IsNull()), disabledAt: IsNull() },
      loadEagerRelations: false,
    });
    const missingIds = linkedUsers.map(user => user.identityId!).filter(identityId => !seenIds.has(identityId));
    if(missingIds.length > Math.max(MIN_DISABLED_LIMIT, linkedUsers.length * MAX_DISABLED_SHARE)) {
      throw new Error(`${missingIds.length} of ${linkedUsers.length} linked users are missing from FMI Identity. None of them was disabled, because this is probably a mistake.`);
    }
    for(const identityId of missingIds) {
      await withLock(async () => {
        if(await this.client.getUser(identityId)) return;
        if(await manager.transaction(manager => this.data.disableUser(identityId, manager))) {
          summary.users.disabled++;
        }
      });
    }
  }

  private async syncDomainsWith(manager: EntityManager) {
    return this.data.syncDomains(await this.client.getDomains(), manager);
  }

  private async saveUser(user: IdentityUser, manager: EntityManager, grantAllRoles = false) {
    if(!await this.data.hasStudyPrograms(user, manager)) {
      await this.syncDomainsWith(manager);
    }
    return this.data.syncUser(user, manager, { grantAllRoles });
  }

}

function getMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
