import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { translate } from "../i18n/translate";

const LOCK_NAME = 'bachelor-fmi-identity';
const LOCK_TIMEOUT_SECONDS = 10;

/**
 * Lets a single change from FMI Identity be read and saved at a time. Otherwise, data that was read
 * earlier could be saved after newer data.
 */
@Injectable()
export class IdentityLockService {

  constructor(private readonly dataSource: DataSource) {}

  /** Changes of this process wait here, so that at most one of them holds a connection while waiting. */
  private queue: Promise<unknown> = Promise.resolve();

  run<T>(callback: () => Promise<T>): Promise<T> {
    const result = this.queue.then(() => this.runWithDatabaseLock(callback));
    this.queue = result.catch(() => {});
    return result;
  }

  /** Other processes, such as the synchronization command, share the same database lock. */
  private async runWithDatabaseLock<T>(callback: () => Promise<T>): Promise<T> {
    const queryRunner = this.dataSource.createQueryRunner();
    try {
      const [{ acquired }] = await queryRunner.query('SELECT GET_LOCK(?, ?) AS acquired', [LOCK_NAME, LOCK_TIMEOUT_SECONDS]);
      if(Number(acquired) !== 1) {
        throw new ServiceUnavailableException(translate('errors.identity.unavailable'), 'IDENTITY_BUSY');
      }
      try {
        return await callback();
      } finally {
        await queryRunner.query('SELECT RELEASE_LOCK(?)', [LOCK_NAME]);
      }
    } finally {
      await queryRunner.release();
    }
  }

}
