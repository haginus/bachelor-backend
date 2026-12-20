import { BadRequestException, ForbiddenException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { TEACHER_COUNTERS, TeacherCounter, teacherCounterQueries, User } from "../entities/user.entity";
import { Enrollment } from "../entities/enrollment.entity";
import { Brackets, EntityManager, FindOptionsRelations, In, Repository, SelectQueryBuilder, DataSource, IsNull } from "typeorm";
import { isEqual, isUndefined, omitBy } from "lodash";
import { SaveUserDto } from "../dto/save-user.dto";
import { UserDto } from "../dto/user.dto";
import { ADDRESS_FIELDS, fillFields, PLACE_OF_BIRTH_FIELDS } from "../user-details";
import { Paper } from "../../papers/entities/paper.entity";
import { CommitteeMember } from "../../grading/entities/committee-member.entity";
import { UserQueryDto, UserSortField } from "../dto/user-query.dto";
import { UserLookupQueryDto, UserLookupResult } from "../dto/user-lookup.dto";
import { EnrollmentsService } from "./enrollments.service";
import { HasRole, hasRoleCondition } from "../has-role";
import { Paginated } from "../../lib/interfaces/paginated.interface";
import { indexArray } from "../../lib/utils";
import { ValidateUserDto } from "../dto/validate-user.dto";
import { TopicsService } from "../../common/services/topics.service";
import { ActivationToken } from "../entities/activation-token.entity";
import { randomBytes } from "crypto";
import { MailService } from "../../mail/mail.service";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { LoggerService } from "../../common/services/logger.service";
import { LogName } from "../../lib/enums/log-name.enum";
import { isStaffRole, StaffRole, UserType } from "../../lib/enums/user-type.enum";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { captureException } from "@sentry/nestjs";
import { translate } from '../../i18n/translate';

@Injectable()
export class UsersService {
  
  constructor(
    @InjectRepository(User) private readonly usersRepository: Repository<User>,
    private readonly enrollmentsService: EnrollmentsService,
    private readonly topicsService: TopicsService,
    private readonly dataSource: DataSource,
    private readonly mailService: MailService,
    private readonly loggerService: LoggerService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  private defaultRelations: FindOptionsRelations<User> = {
    profile: true,
    enrollments: {
      studyProgram: { domain: true },
    },
  };

  /** Lists users, without the disabled ones, along with their enrollments. Graduates are only included if asked. */
  async findAll(query: UserQueryDto): Promise<Paginated<User>> {
    const filters = this.getFilteredQueryBuilder(query, false);
    const { count } = (await filters.clone().select('COUNT(DISTINCT user.id)', 'count').getRawOne<{ count: string }>())!;

    // Find the users of the page first: joined enrollments would otherwise count towards the limit.
    const page = await filters
      .select('user.id', 'id')
      .addSelect(this.getSortExpression(query.sortBy), 'sortValue')
      .groupBy('user.id')
      .orderBy('sortValue', query.sortDirection.toUpperCase() as 'ASC' | 'DESC')
      .addOrderBy('id', 'ASC')
      .limit(query.limit)
      .offset(query.offset)
      .getRawMany<{ id: number }>();
    if(page.length === 0) {
      return { rows: [], count: Number(count) };
    }
    const qb = this.getFilteredQueryBuilder(query, true)
      .addSelect('enrollment.hasPaper')
      .andWhere('user.id IN (:...pageIds)', { pageIds: page.map(({ id }) => id) });
    if(query.detailed) {
      qb.addSelect(TEACHER_COUNTERS.map(counter => `user.${counter}`));
    }
    const users = await qb.getMany();
    await this.enrollmentsService.loadResults(users.flatMap(user => user.enrollments));
    const usersById = indexArray(users, user => user.id);
    return { rows: page.map(({ id }) => usersById[id]), count: Number(count) };
  }

  private getFilteredQueryBuilder(query: UserQueryDto, selectEnrollments: boolean): SelectQueryBuilder<User> {
    const qb = this.usersRepository.createQueryBuilder('user');

    const enrollmentConditions: string[] = [];
    if(query.studyProgramId) enrollmentConditions.push('enrollment.studyProgramId = :studyProgramId');
    if(query.groupName) enrollmentConditions.push('enrollment.groupName = :groupName');
    if(query.promotionYear) enrollmentConditions.push('enrollment.promotionYear = :promotionYear');
    if(query.domainId) {
      enrollmentConditions.push('enrollment.studyProgramId IN (SELECT id FROM study_programs WHERE domainId = :domainId)');
    }
    const requiresEnrollment = query.role === UserType.Student || enrollmentConditions.length > 0;
    if(!query.includeGraduates) {
      enrollmentConditions.push('enrollment.graduatedAt IS NULL');
    }
    const joinCondition = enrollmentConditions.join(' AND ') || undefined;
    if(requiresEnrollment) {
      qb.innerJoin('user.enrollments', 'enrollment', joinCondition);
    } else {
      qb.leftJoin('user.enrollments', 'enrollment', joinCondition);
    }
    qb.leftJoin('enrollment.studyProgram', 'studyProgram').leftJoin('studyProgram.domain', 'domain');
    if(selectEnrollments) {
      qb.addSelect(['enrollment', 'studyProgram', 'domain']);
    }
    qb.setParameters({
      studyProgramId: query.studyProgramId,
      groupName: query.groupName,
      promotionYear: query.promotionYear,
      domainId: query.domainId,
    });

    qb.where('user.disabledAt IS NULL');
    if(query.role) {
      qb.andWhere(hasRoleCondition('user', query.role));
    }
    (['lastName', 'firstName', 'email'] as const).forEach(field => {
      if(query[field]) {
        qb.andWhere(`user.${field} LIKE :${field}`, { [field]: `%${query[field]}%` });
      }
    });
    if(query.search) {
      this.addSearch(qb, query.search, true);
    }
    if(query.onlyMissingPlagiarismReports) {
      qb.andWhere(`(${teacherCounterQueries.submittedPaperCount('user.id')}) > (${teacherCounterQueries.plagiarismReportCount('user.id')})`);
    }
    return qb;
  }

  private addSearch(qb: SelectQueryBuilder<User>, search: string, includeEmail: boolean) {
    qb.andWhere(new Brackets(where => {
      where
        .where(`CONCAT(user.firstName, ' ', user.lastName) LIKE :search`)
        .orWhere(`CONCAT(user.lastName, ' ', user.firstName) LIKE :search`);
      if(includeEmail) {
        where.orWhere('user.email LIKE :search');
      }
    })).setParameter('search', `%${search}%`);
  }

  private getSortExpression(sortBy: UserSortField): string {
    switch(sortBy) {
      case 'groupName':
      case 'promotionYear':
        return `MIN(enrollment.${sortBy})`;
      case 'domain':
        return 'MIN(domain.name)';
      case 'id':
      case 'firstName':
      case 'lastName':
      case 'cnp':
      case 'email':
        return `user.${sortBy}`;
      default:
        return `(${teacherCounterQueries[sortBy satisfies TeacherCounter]('user.id')})`;
    }
  }

  /** Finds users by name. Only returns what is needed to pick one. */
  async lookup(query: UserLookupQueryDto): Promise<Paginated<UserLookupResult>> {
    const qb = this.usersRepository.createQueryBuilder('user')
      .where(hasRoleCondition('user', query.role));
    if(query.ids) {
      qb.andWhere('user.id IN (:...ids)', { ids: query.ids.length > 0 ? query.ids : [0] });
    } else {
      // A user that was already picked can still be looked up by ID
      qb.andWhere('user.disabledAt IS NULL');
    }
    if(query.search) {
      this.addSearch(qb, query.search, false);
    }
    const [users, count] = await qb
      .orderBy('user.lastName').addOrderBy('user.firstName').addOrderBy('user.id')
      .take(query.limit).skip(query.offset)
      .getManyAndCount();
    return {
      rows: users.map(({ id, title, firstName, lastName, fullName }) => ({ id, title, firstName, lastName, fullName })),
      count,
    };
  }

  /** Finds a user with all their enrollments and, for teachers, their counters. */
  async findOneDetailed(id: number): Promise<User> {
    const qb = this.usersRepository.createQueryBuilder('user')
      .leftJoinAndSelect('user.profile', 'profile')
      .leftJoinAndSelect('user.enrollments', 'enrollment')
      .leftJoinAndSelect('enrollment.studyProgram', 'studyProgram')
      .leftJoinAndSelect('studyProgram.domain', 'domain')
      .where('user.id = :id', { id });
    const user = await qb.getOne();
    if(!user) {
      throw new NotFoundException(translate('errors.users.notFound'));
    }
    await this.enrollmentsService.loadSessionDetails(user.enrollments);
    if(user.roles.includes(UserType.Teacher)) {
      const counters = await this.usersRepository.createQueryBuilder('user')
        .select(['user.id', ...TEACHER_COUNTERS.map(counter => `user.${counter}`)])
        .where('user.id = :id', { id })
        .getOneOrFail();
      TEACHER_COUNTERS.forEach(counter => user[counter] = counters[counter]);
    }
    return user;
  }

  async findOneWithRole(id: number, role: UserType): Promise<User> {
    const user = await this.usersRepository.findOneBy({ id, roles: HasRole(role), disabledAt: IsNull() });
    if(!user) {
      throw new NotFoundException(translate('errors.users.notFound'));
    }
    return user;
  }

  async findAllByIdsWithRole(ids: number[], role: UserType): Promise<User[]> {
    const users = await this.usersRepository.findBy({ id: In(ids), roles: HasRole(role), disabledAt: IsNull() });
    if(users.length !== ids.length) {
      throw new NotFoundException(translate('errors.users.someNotFound'));
    }
    return users;
  }

  async findOne(id: number): Promise<User> {
    const user = await this.usersRepository.findOne({ 
      where: { id },
      relations: this.defaultRelations,
    });
    if(!user) {
      throw new NotFoundException();
    }
    await this.enrollmentsService.loadSessionDetails(user.enrollments);
    return user;
  }

  /** Finds the account that can sign in with an email address. Disabled accounts are ignored. */
  async findOneByEmailNullable(email: string, manager?: EntityManager): Promise<User | null> {
    if(!email) {
      // TypeORM ignores undefined conditions, so this would match any user
      return null;
    }
    manager = manager || this.dataSource.manager;
    const user = await manager.findOne(User, {
      where: { email, disabledAt: IsNull() },
      relations: this.defaultRelations,
    });
    if(user) {
      await this.enrollmentsService.loadSessionDetails(user.enrollments);
    }
    return user;
  }

  /** Checks that an email address can be given to an existing user. */
  async checkEmailExists(email: string, userId: number): Promise<void> {
    const user = await this.usersRepository.findOneBy({ email });
    if(user && user.id !== userId) {
      throw new BadRequestException(translate('errors.users.emailExists'));
    }
  }

  /**
   * Creates a user with at least one role, and sends them an activation email.
   * Accounts are never erased, so if a deleted one has the same email address it is enabled again.
   * It has to be activated like a new account.
   */
  async create({ roles, enrollments = [], ...details }: SaveUserDto, requestUser?: RequestUser): Promise<User> {
    roles ??= [UserType.Student];
    if(roles.length === 0) {
      throw new BadRequestException(translate('errors.users.roleRequired'));
    }
    this.checkRoles(roles, [], enrollments.length, requestUser);
    const staffRoles = roles.filter(isStaffRole);
    const user = await this.dataSource.transaction(async manager => {
      const existingUser = await manager.findOne(User, { where: { email: details.email }, relations: { enrollments: true } });
      if(existingUser && !existingUser.disabledAt) {
        throw new BadRequestException(translate('errors.users.emailExists'));
      }
      if(existingUser?.identityId) {
        // It was disabled because the FMI Identity account is gone
        throw new BadRequestException(translate('errors.users.managedByIdentity'));
      }
      const { enrollments: _, ...existingDetails } = existingUser || {};
      const user = await manager.save(manager.create(User, {
        ...existingDetails,
        ...omitBy(details, isUndefined),
        roles,
        validated: this.isValidatedByDefault(staffRoles),
        passwordHash: null,
        disabledAt: null,
      }));
      await this.loggerService.log({ name: LogName.UserCreated, userId: user.id, meta: { payload: { ...details, roles } } }, { user: requestUser, manager });
      for(const { id: _, ...enrollment } of enrollments) {
        await this.enrollmentsService.create(user.id, enrollment, requestUser, manager);
      }
      await this.sendActivationEmail(user, manager);
      return user;
    });
    return this.findOneDetailed(user.id);
  }

  /** Saves everything at once: if a part of it cannot be saved, nothing changes. */
  async update(id: number, { roles, enrollments, ...details }: SaveUserDto, requestUser?: RequestUser): Promise<{ result: User; documentsGenerated: boolean; }> {
    const user = await this.findOneDetailed(id);
    this.checkNotManagedByIdentity(user);
    this.checkNotDeleted(user);
    const changes = this.getDetailChanges(user, details);
    const hasDetailChanges = Object.keys(changes).length > 0;
    if(hasDetailChanges) {
      this.checkCanEditDetails(user, requestUser);
      if(user.enrollments.some(enrollment => this.enrollmentsService.isLocked(enrollment))) {
        throw new BadRequestException(translate('errors.enrollments.validatedPaperReadOnly'));
      }
    }
    if(changes.email) {
      await this.checkEmailExists(changes.email, id);
    }
    roles ??= user.roles;
    if(!roles.includes(UserType.Student)) {
      // Without the role, the enrollments are removed
      enrollments ??= [];
    }
    this.checkRoles(roles, user.roles, (enrollments ?? user.enrollments).length, requestUser);
    if(!isEqual([...roles].sort(), [...user.roles].sort())) {
      changes.roles = roles;
      changes.validated = user.validated || this.isValidatedByDefault(roles.filter(isStaffRole));
    }
    const enrollmentsChanged = await this.dataSource.transaction(async manager => {
      const enrollmentsChanged = !!enrollments && await this.enrollmentsService.replaceAll(user, enrollments, manager, requestUser);
      if(Object.keys(changes).length > 0) {
        await manager.save(manager.create(User, { id, ...changes }));
        await this.loggerService.log({ name: LogName.UserUpdated, userId: id, meta: { payload: changes } }, { user: requestUser, manager });
      }
      return enrollmentsChanged;
    });
    const result = await this.findOneDetailed(id);
    const documentsGenerated = (hasDetailChanges || enrollmentsChanged) && await this.enrollmentsService.refreshDocuments(result.enrollments);
    return { result, documentsGenerated };
  }

  private getDetailChanges(user: User, { address, placeOfBirth, ...details }: UserDto): Partial<User> {
    const changes = omitBy(details, (value, key) => value === undefined || value === user[key as keyof User]) as Partial<User>;
    if(address && !isEqual(fillFields(address, ADDRESS_FIELDS), fillFields(user.address, ADDRESS_FIELDS))) {
      changes.address = fillFields(address, ADDRESS_FIELDS);
    }
    if(placeOfBirth && !isEqual(fillFields(placeOfBirth, PLACE_OF_BIRTH_FIELDS), fillFields(user.placeOfBirth, PLACE_OF_BIRTH_FIELDS))) {
      changes.placeOfBirth = fillFields(placeOfBirth, PLACE_OF_BIRTH_FIELDS);
    }
    return changes;
  }

  /** Students are the users that have enrollments. Only administrators manage the other roles. */
  private checkRoles(roles: UserType[], currentRoles: UserType[], enrollmentCount: number, requestUser?: RequestUser) {
    const getStaffRoles = (roles: UserType[]) => roles.filter(isStaffRole).sort();
    if(!isEqual(getStaffRoles(roles), getStaffRoles(currentRoles))) {
      this.checkIsAdmin(requestUser);
    }
    const isStudent = roles.includes(UserType.Student);
    if(isStudent && enrollmentCount === 0) {
      throw new BadRequestException(translate('errors.users.enrollmentRequired'));
    }
    if(!isStudent && enrollmentCount > 0) {
      throw new BadRequestException(translate('errors.users.studentRoleRequired'));
    }
  }

  /**
   * Blocks and hides the account. The record is kept, because logs and documents refer to it.
   * Secretaries can only delete students that have no other role.
   */
  async delete(id: number, requestUser: RequestUser): Promise<void> {
    const user = await this.findOneDetailed(id);
    this.checkNotManagedByIdentity(user);
    if(user.id === requestUser.id) {
      throw new BadRequestException(translate('errors.users.ownAccount'));
    }
    if(requestUser.type !== UserType.Admin && !isEqual(user.roles, [UserType.Student])) {
      throw new ForbiddenException(translate('errors.users.staffDeletion'));
    }
    this.checkNotDeleted(user);
    await this.dataSource.transaction(async manager => {
      // Those from closed sessions are kept, because the account is only disabled
      const sessionId = await this.sessionSettingsService.getSessionId();
      if(await manager.existsBy(Paper, { teacherId: id, submission: { sessionId } })) {
        throw new BadRequestException(translate('errors.users.hasPapers'));
      }
      if(await manager.existsBy(CommitteeMember, { teacherId: id, committee: { sessionId } })) {
        throw new BadRequestException(translate('errors.users.hasCommittees'));
      }
      await this.enrollmentsService.removeAll(user, manager, requestUser);
      await manager.update(User, id, { disabledAt: new Date(), roles: [] });
      await this.loggerService.log({ name: LogName.UserDeleted, userId: id, meta: { roles: user.roles } }, { user: requestUser, manager });
    });
  }

  private checkNotDeleted(user: User) {
    if(user.disabledAt) {
      throw new NotFoundException(translate('errors.users.notFound'));
    }
  }

  private checkNotManagedByIdentity(user: User) {
    if(user.identityId) {
      throw new BadRequestException(translate('errors.users.managedByIdentity'));
    }
  }

  /** Teachers have to confirm their account, other staff members do not. */
  private isValidatedByDefault(staffRoles: StaffRole[]): boolean {
    return staffRoles.includes(UserType.Admin) || staffRoles.includes(UserType.Secretary);
  }

  private checkIsAdmin(requestUser?: RequestUser) {
    if(requestUser && requestUser.type !== UserType.Admin) {
      throw new ForbiddenException();
    }
  }

  /** Secretaries manage students. They have no access to the other users. */
  checkCanManage(user: User, requestUser: RequestUser) {
    if(requestUser.type !== UserType.Admin && !user.roles.includes(UserType.Student)) {
      throw new ForbiddenException();
    }
  }

  /**
   * Only administrators can edit staff members, even if they are also students. Otherwise, a secretary
   * could take over an account by changing its email address and resetting the password.
   */
  canEditDetails(user: User, requestUser?: RequestUser): boolean {
    return !requestUser || requestUser.type === UserType.Admin || (
      requestUser.type === UserType.Secretary && user.roles.includes(UserType.Student) && !user.roles.some(isStaffRole)
    );
  }

  private checkCanEditDetails(user: User, requestUser?: RequestUser) {
    if(!this.canEditDetails(user, requestUser)) {
      throw new ForbiddenException(translate('errors.users.staffDetailsReadOnly'));
    }
  }

  async sendActivationEmail(user: User, manager?: EntityManager): Promise<void> {
    manager = manager || this.dataSource.manager;
    const activationTokenRepository = manager.getRepository(ActivationToken);
    const activationToken = activationTokenRepository.create({
      token: randomBytes(64).toString('hex'),
      user,
    });
    await activationTokenRepository.save(activationToken);
    await this.mailService.sendWelcomeEmail(user, activationToken.token).catch(err => {
      captureException(err);
      throw new InternalServerErrorException(translate('errors.users.activationEmailFailed'));
    });
  }

  /** Staff confirm their account once, students confirm each enrollment and choose its topics. */
  async validate(requestUser: RequestUser, dto: ValidateUserDto): Promise<User> {
    const user = await this.findOne(requestUser.id);
    if(requestUser.type === UserType.Student) {
      const enrollment = user.enrollments.find(enrollment => enrollment.id === requestUser.enrollmentId);
      if(!enrollment) {
        throw new NotFoundException();
      }
      if(enrollment.validated) {
        return user;
      }
      const topics = await this.topicsService.findByIds(dto.topicIds || []);
      if(topics.length === 0) {
        throw new BadRequestException(translate('errors.users.topicRequired'));
      }
      await this.dataSource.transaction(async manager => {
        await this.loggerService.log({ name: LogName.UserValidated, userId: user.id, meta: { enrollmentId: enrollment.id } }, { user: requestUser, manager });
        await manager.save(manager.create(Enrollment, { id: enrollment.id, validated: true, topics }));
      });
    } else {
      if(user.validated) {
        return user;
      }
      await this.dataSource.transaction(async manager => {
        await this.loggerService.log({ name: LogName.UserValidated, userId: user.id }, { user: requestUser, manager });
        await manager.update(User, user.id, { validated: true });
      });
    }
    return this.findOne(user.id);
  }

}
