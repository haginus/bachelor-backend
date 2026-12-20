import { ConflictException, Injectable, Logger } from "@nestjs/common";
import { isEqual } from "lodash";
import { EntityManager, FindOptionsWhere, In, IsNull } from "typeorm";
import type { Domain as IdentityDomain, User as IdentityUser } from "@fmi-identity/sdk/node";
import { LoggerService } from "../common/services/logger.service";
import { LogName } from "../lib/enums/log-name.enum";
import { DomainType } from "../lib/enums/domain-type.enum";
import { PaperType } from "../lib/enums/paper-type.enum";
import { UserType } from "../lib/enums/user-type.enum";
import { unaccent } from "../lib/utils";
import { Paper } from "../papers/entities/paper.entity";
import { Domain } from "../users/entities/domain.entity";
import { Enrollment } from "../users/entities/enrollment.entity";
import { StudyProgram } from "../users/entities/study-program.entity";
import { User } from "../users/entities/user.entity";
import { EnrollmentsService } from "../users/services/enrollments.service";
import { ADDRESS_FIELDS, fillFields, PLACE_OF_BIRTH_FIELDS } from "../users/user-details";
import { translate } from "../i18n/translate";

const USER_FIELDS = [
  'firstName', 'lastName', 'title', 'position', 'email', 'language', 'birthLastName', 'parentInitial', 'cnp',
  'identityCardNumber', 'passportNumber', 'residencePermitNumber', 'personalEmail', 'fatherFirstName', 'motherFirstName',
  'dateOfBirth', 'civilStatus', 'citizenship', 'ethnicity', 'landline', 'mobile',
] as const satisfies (keyof User & keyof IdentityUser)[];

type IdentityEnrollment = IdentityUser['enrollments'][number];

/** FMI Identity omits the fields that this application is not allowed to read. */
export type IdentityUserSnapshot = Pick<IdentityUser, 'id'> & Partial<IdentityUser>;

/** What a synchronization did to the domains or study programs that were not linked before */
export interface LinkSummary {
  linked: string[];
  created: string[];
  /** Records that only exist here. If one was added too, their names are probably different. */
  unlinked: string[];
}

export interface DomainSyncResult {
  domains: LinkSummary;
  studyPrograms: LinkSummary;
}

export type UserSyncResult = { userId: number; action: 'created' | 'linked' | 'updated' | 'unchanged'; };

/**
 * Saves data received from FMI Identity. Records are matched by their FMI Identity ID. Those that are
 * not linked yet are matched by their own details, and linked.
 */
@Injectable()
export class IdentityDataService {

  constructor(
    private readonly loggerService: LoggerService,
    private readonly enrollmentsService: EnrollmentsService,
  ) {}

  private readonly logger = new Logger(IdentityDataService.name);

  // Domains and study programs

  /** Nothing is deleted here: what was removed from FMI Identity may still have students or offers. */
  async syncDomains(identityDomains: IdentityDomain[], manager: EntityManager): Promise<DomainSyncResult> {
    const result = createDomainSyncResult();
    const domains = await manager.find(Domain);
    const studyPrograms = await manager.find(StudyProgram, { relations: { domain: true } });
    for(const { id: identityId, name, type, studyPrograms: identityPrograms } of identityDomains) {
      let domain = domains.find(domain => domain.identityId === identityId);
      if(!domain) {
        domain = domains.find(domain => !domain.identityId && domain.type === type && isSameName(domain.name, name));
        result.domains[domain ? 'linked' : 'created'].push(describeDomain({ name, type }));
      }
      if(!domain) {
        domain = manager.create(Domain, {
          // Bachelor domains have two paper types, so an administrator has to choose one
          paperType: type === DomainType.Master ? PaperType.Master : null,
          hasWrittenExam: false,
        });
        domains.push(domain);
      }
      await manager.save(Object.assign(domain, { identityId, name, type }));

      for(const { id: identityId, name, studyForm, studyYears } of identityPrograms) {
        let studyProgram = studyPrograms.find(studyProgram => studyProgram.identityId === identityId);
        if(!studyProgram) {
          studyProgram = studyPrograms.find(studyProgram => (
            !studyProgram.identityId && studyProgram.domain?.id === domain.id &&
            studyProgram.studyForm === studyForm && isSameName(studyProgram.name, name)
          ));
          result.studyPrograms[studyProgram ? 'linked' : 'created'].push(describeStudyProgram({ name, studyForm, domain }));
        }
        studyProgram ??= manager.create(StudyProgram, { catalogName: null });
        await manager.save(Object.assign(studyProgram, { identityId, name, studyForm, studyYears, domain }));
      }
    }
    result.domains.unlinked = domains.filter(({ identityId }) => !identityId).map(describeDomain);
    result.studyPrograms.unlinked = studyPrograms.filter(({ identityId }) => !identityId).map(describeStudyProgram);
    return result;
  }

  /** Whether the study programs of a user are known. If not, the domains have to be synchronized first. */
  async hasStudyPrograms({ enrollments = [] }: IdentityUserSnapshot, manager: EntityManager): Promise<boolean> {
    const ids = [...new Set(enrollments.map(enrollment => enrollment.group.studyProgram.id))];
    return ids.length === 0 || await manager.countBy(StudyProgram, { identityId: In(ids) }) === ids.length;
  }

  // Users

  /**
   * Administrator and secretary roles are only granted when the user signs in. No role is ever removed,
   * because administrators can also grant them here.
   */
  async syncUser(data: IdentityUserSnapshot, manager: EntityManager, { grantAllRoles = false } = {}): Promise<UserSyncResult | null> {
    let user = await this.findUser({ identityId: data.id }, manager);
    let action: UserSyncResult['action'] = 'updated';
    if(!user) {
      user = await this.findUserToLink(data, manager);
      action = 'linked';
    }
    if(!user) {
      if(!data.firstName || !data.lastName || !data.email) {
        return null;
      }
      user = manager.create(User, { roles: [], validated: false, passwordHash: null, enrollments: [] });
      action = 'created';
    }
    const changes = this.getUserChanges(user, data);
    if(changes.email) {
      await this.checkEmailAvailable(changes.email, user.id, manager);
    }
    const grantedRoles = (data.roles || []).filter(role => role === UserType.Teacher || (grantAllRoles && role !== UserType.Student));
    const roles = [...new Set([...user.roles, ...grantedRoles])];
    const userId = user.id ?? (await manager.save(manager.create(User, { ...changes, roles, validated: false }))).id;
    const enrollmentsChanged = !!data.enrollments && await this.syncEnrollments(userId, data.enrollments, manager);

    // The student role depends on the enrollments
    const isStudent = await manager.existsBy(Enrollment, { userId });
    changes.roles = [...roles.filter(role => role !== UserType.Student), ...(isStudent ? [UserType.Student] : [])];
    if(isEqual([...changes.roles].sort(), [...user.roles].sort())) {
      delete changes.roles;
    }
    if(!user.validated && grantedRoles.some(role => role !== UserType.Teacher)) {
      changes.validated = true;
    }
    const changedFields = Object.keys(changes);
    if(changedFields.length > 0) {
      // Saved as an entity, because the embedded columns cannot be updated partially
      await manager.save(manager.create(User, { id: userId, ...changes }));
    }
    if(changedFields.length === 0 && !enrollmentsChanged) {
      return { userId, action: 'unchanged' };
    }
    await this.loggerService.log({
      name: action === 'created' ? LogName.UserCreated : LogName.UserUpdated,
      userId,
      // Only the names of the fields: the values are personal data
      meta: { source: 'fmi-identity', changedFields, enrollmentsChanged },
    }, { manager });
    return { userId, action };
  }

  private findUser(where: FindOptionsWhere<User>, manager: EntityManager) {
    return manager.findOne(User, { where });
  }

  /** Finds an existing account of the same person. Email addresses are managed by the faculty in both applications. */
  private async findUserToLink({ email, cnp }: IdentityUserSnapshot, manager: EntityManager): Promise<User | null> {
    const userByEmail = email ? await this.findUser({ email }, manager) : null;
    const usersByCnp = cnp ? await manager.findBy(User, { cnp, identityId: IsNull() }) : [];
    if(!userByEmail) {
      return usersByCnp.length === 1 ? usersByCnp[0] : null;
    }
    const isSamePerson = !userByEmail.identityId
      && (!cnp || !userByEmail.cnp || userByEmail.cnp === cnp)
      && usersByCnp.every(user => user.id === userByEmail.id);
    if(!isSamePerson) {
      throw this.createConflict(userByEmail.id);
    }
    return userByEmail;
  }

  private async checkEmailAvailable(email: string, userId: number | undefined, manager: EntityManager) {
    const user = await this.findUser({ email }, manager);
    if(user && user.id !== userId) {
      throw this.createConflict(user.id);
    }
  }

  private createConflict(userId: number) {
    return new ConflictException(translate('errors.identity.conflict', { userId }), 'IDENTITY_CONFLICT');
  }

  /** Details that are missing in FMI Identity do not overwrite the ones added here. */
  private getUserChanges(user: User, data: IdentityUserSnapshot): Partial<User> {
    const changes: Partial<User> = {};
    if(user.identityId !== data.id) changes.identityId = data.id;
    if(user.disabledAt) changes.disabledAt = null;
    for(const field of USER_FIELDS) {
      if(data[field] != null && data[field] !== user[field]) {
        Object.assign(changes, { [field]: data[field] });
      }
    }
    // These are replaced as a whole. Otherwise, the old apartment would be kept in a new address.
    const address = fillFields(data.address, ADDRESS_FIELDS);
    if(hasValues(address) && !isEqual(address, fillFields(user.address, ADDRESS_FIELDS))) changes.address = address;
    const placeOfBirth = fillFields(data.placeOfBirth, PLACE_OF_BIRTH_FIELDS);
    if(hasValues(placeOfBirth) && !isEqual(placeOfBirth, fillFields(user.placeOfBirth, PLACE_OF_BIRTH_FIELDS))) changes.placeOfBirth = placeOfBirth;
    return changes;
  }

  /** Blocks the account of a user that was deleted from FMI Identity. Their data is kept. */
  async disableUser(identityId: string, manager: EntityManager): Promise<boolean> {
    const user = await this.findUser({ identityId, disabledAt: IsNull() }, manager);
    if(!user) {
      return false;
    }
    await manager.update(User, user.id, { disabledAt: new Date() });
    await this.loggerService.log({
      name: LogName.UserUpdated,
      userId: user.id,
      meta: { source: 'fmi-identity', changedFields: ['disabledAt'] },
    }, { manager });
    return true;
  }

  // Enrollments

  private async syncEnrollments(userId: number, identityEnrollments: IdentityEnrollment[], manager: EntityManager): Promise<boolean> {
    let hasChanges = false;
    const enrollments = await manager.find(Enrollment, { where: { userId }, withDeleted: true });
    const studyPrograms = await manager.findBy(StudyProgram, { identityId: In(identityEnrollments.map(({ group }) => group.studyProgram.id)) });
    const studyProgramIds = new Map(studyPrograms.map(({ id, identityId }) => [identityId, id]));

    for(const { id: identityId, group, enrollmentNumber, enrollmentYear, fundingType } of identityEnrollments) {
      const studyProgramId = studyProgramIds.get(group.studyProgram.id);
      if(!studyProgramId) {
        throw new Error(`Unknown FMI Identity study program: ${group.studyProgram.id}`);
      }
      const fields = {
        identityId,
        studyProgramId,
        groupName: group.name,
        promotionYear: group.promotionYear,
        enrollmentNumber,
        enrollmentYear,
        // As with the user details, a missing value does not erase the one stored here
        ...(fundingType && { fundingForm: fundingType }),
        deletedAt: null,
      };
      const enrollment = enrollments.find(enrollment => enrollment.identityId === identityId)
        || this.findEnrollmentToLink(enrollments, studyProgramId, enrollmentNumber);
      if(!enrollment) {
        await manager.save(manager.create(Enrollment, { ...fields, userId }));
        hasChanges = true;
      } else if((Object.keys(fields) as (keyof typeof fields)[]).some(field => enrollment[field] !== fields[field])) {
        await manager.save(manager.merge(Enrollment, enrollment, fields));
        hasChanges = true;
      }
    }

    const identityIds = new Set(identityEnrollments.map(enrollment => enrollment.id));
    for(const enrollment of enrollments) {
      const wasRemoved = enrollment.identityId && !identityIds.has(enrollment.identityId) && !enrollment.deletedAt && !enrollment.graduatedAt;
      if(wasRemoved && await this.removeEnrollment(enrollment, manager)) {
        hasChanges = true;
      }
    }
    return hasChanges;
  }

  /** Prefers the same enrollment number, then the only active enrollment in the study program. */
  private findEnrollmentToLink(enrollments: Enrollment[], studyProgramId: number, enrollmentNumber: string): Enrollment | undefined {
    const candidates = enrollments.filter(enrollment => (
      !enrollment.identityId && !enrollment.deletedAt && enrollment.studyProgramId === studyProgramId
    ));
    const active = candidates.filter(enrollment => !enrollment.graduatedAt);
    return candidates.find(enrollment => enrollment.enrollmentNumber.trim() === enrollmentNumber.trim())
      || (active.length === 1 ? active[0] : undefined);
  }

  /** Enrollments that have a paper are kept, because the paper and its submission depend on them. */
  private async removeEnrollment({ id }: Enrollment, manager: EntityManager): Promise<boolean> {
    if(await manager.existsBy(Paper, { enrollmentId: id })) {
      this.logger.warn(`Enrollment ${id} was removed from FMI Identity, but it has a paper, so it was kept.`);
      return false;
    }
    await this.enrollmentsService.archive(id, manager);
    return true;
  }

}

export function createDomainSyncResult(): DomainSyncResult {
  return {
    domains: { linked: [], created: [], unlinked: [] },
    studyPrograms: { linked: [], created: [], unlinked: [] },
  };
}

function describeDomain({ name, type }: Pick<Domain, 'name' | 'type'>): string {
  return `${name} (${type})`;
}

function describeStudyProgram({ name, studyForm, domain }: Pick<StudyProgram, 'name' | 'studyForm' | 'domain'>): string {
  return `${domain ? `${describeDomain(domain)} / ` : ''}${name} (${studyForm})`;
}

function isSameName(a: string, b: string): boolean {
  const normalize = (name: string) => unaccent(name).toLowerCase().replace(/\s+/g, ' ').trim();
  return normalize(a) === normalize(b);
}

function hasValues(object: Record<string, string | null>): boolean {
  return Object.values(object).some(Boolean);
}
