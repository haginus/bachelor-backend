import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Paper } from "../entities/paper.entity";
import { FindOptionsRelations, FindOptionsWhere, In, Repository, DataSource, IsNull, EntityManager } from "typeorm";
import { merge } from "lodash";
import { PaperQueryDto } from "../dto/paper-query.dto";
import { Paginated } from "../../lib/interfaces/paginated.interface";
import { User } from "../../users/entities/user.entity";
import { HasRole } from "../../users/has-role";
import { Enrollment } from "../../users/entities/enrollment.entity";
import { getMissingUserDetails } from "../../users/user-details";
import { DocumentReuploadRequest } from "../entities/document-reupload-request.entity";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { UserType } from "../../lib/enums/user-type.enum";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { deepDiff, inclusiveDate } from "../../lib/utils";
import { TopicsService } from "../../common/services/topics.service";
import { DocumentsService } from "./documents.service";
import { CreatePaperDto } from "../dto/create-paper.dto";
import { MailService } from "../../mail/mail.service";
import { RequiredDocumentsService } from "./required-documents.service";
import { Application } from "../../offers/entities/application.entity";
import { LoggerService } from "../../common/services/logger.service";
import { LogName } from "../../lib/enums/log-name.enum";
import { captureException } from "@sentry/nestjs";
import { Submission } from "../../grading/entities/submission.entity";
import { UpdatePaperDto } from "../dto/update-paper.dto";
import { translate } from '../../i18n/translate';

@Injectable()
export class PapersService {
  
  constructor(
    @InjectRepository(Paper) private readonly papersRepository: Repository<Paper>,
    private readonly sessionSettingsService: SessionSettingsService,
    private readonly topicsService: TopicsService,
    private readonly documentsService: DocumentsService,
    private readonly requiredDocumentsService: RequiredDocumentsService,
    private readonly dataSource: DataSource,
    private readonly mailService: MailService,
    private readonly loggerService: LoggerService,
  ) {}

  defaultRelations: FindOptionsRelations<Paper> = {
    enrollment: {
      user: true,
    },
    submission: {
      documents: true,
      documentReuploadRequests: true,
    },
    teacher: true,
    topics: true,
    committee: true,
  };

  private mergeRelations(relations: FindOptionsRelations<Paper>): FindOptionsRelations<Paper> {
    return merge({}, this.defaultRelations, relations);
  }

  async findOne(id: number, user?: RequestUser): Promise<Paper> {
    return this.findOneWhere({ id }, user);
  }

  async findOneBySubmission(submissionId: number, user?: RequestUser): Promise<Paper> {
    return this.findOneWhere({ submissionId }, user);
  }

  private async findOneWhere(where: FindOptionsWhere<Paper>, user?: RequestUser): Promise<Paper> {
    const paper = await this.papersRepository.findOne({
      where: { ...where, ...await this.getSessionFilter() },
      relations: this.defaultRelations,
    });
    if(!paper) {
      throw new NotFoundException();
    }
    if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary) {
      if(user.type === UserType.Student && paper.enrollmentId !== user.enrollmentId || user.type === UserType.Teacher && paper.teacherId !== user.id) {
        throw new ForbiddenException();
      }
    }
    return paper;
  }

  private async getSessionFilter(): Promise<FindOptionsWhere<Paper>> {
    return { submission: { sessionId: await this.sessionSettingsService.getSessionId() } };
  }

  async findOneByEnrollment(enrollmentId: number): Promise<Paper> {
    const paper = await this.papersRepository.findOne({
      where: { enrollmentId, ...await this.getSessionFilter() },
      relations: this.mergeRelations({ 
        committee: { 
          members: { teacher: true }, 
          activityDays: true 
        },
        grades: {
          committeeMember: {
            teacher: { profile: false }
          }
        }
      }),
    });
    if(!paper) {
      throw new NotFoundException();
    }
    return paper;
  }

  async findAllByTeacher(teacherId: number): Promise<Paper[]> {
    return this.papersRepository.find({
      where: { teacherId, ...await this.getSessionFilter() },
      relations: this.mergeRelations({ 
        teacher: false, 
        enrollment: { studyProgram: true },
        submission: { documentReuploadRequests: false },
        grades: true,
      }),
    });
  }

  private async _getQueryBuilder(query: PaperQueryDto) {
    const qb = this.papersRepository.createQueryBuilder('paper')
      .leftJoinAndSelect('paper.enrollment', 'enrollment')
      .leftJoinAndSelect('enrollment.user', 'user')
      .leftJoinAndSelect('paper.teacher', 'teacher')
      .leftJoinAndSelect('paper.topics', 'topics')
      .leftJoinAndSelect('paper.committee', 'committee')
      .innerJoinAndSelect('paper.submission', 'submission', 'submission.sessionId = :sessionId', {
        sessionId: await this.sessionSettingsService.getSessionId(),
      });
    
    if(query.minified !== true) {
      qb.leftJoinAndSelect('submission.documents', 'documents')
        .leftJoinAndSelect('submission.documentReuploadRequests', 'documentReuploadRequests')
        .leftJoinAndSelect('paper.grades', 'grades')
        .leftJoinAndSelect('grades.committeeMember', 'committeeMember')
        .leftJoinAndSelect('committeeMember.teacher', 'committeeMemberTeacher');
    }
    
    if(query.validity) {
      if(query.validity === 'not_invalid') {
        qb.andWhere('(submission.isValid IS NULL OR submission.isValid = TRUE)');
      } else if(query.validity === 'not_validated') {
        qb.andWhere('submission.isValid IS NULL');
      } else {
        qb.andWhere('submission.isValid = :isValid', { isValid: query.validity === 'valid' });
      }
    }
    if(query.title) {
      qb.andWhere('paper.title LIKE :title', { title: `%${query.title}%` });
    }
    if(query.type) {
      qb.andWhere('paper.type = :type', { type: query.type });
    }
    if(query.submitted !== undefined) {
      qb.andWhere(`submission.isSubmitted = :isSubmitted`, { isSubmitted: query.submitted });
    }
    if(query.assigned !== undefined && !query.assignedTo) {
      qb.andWhere(`paper.committeeId IS ${query.assigned ? 'NOT' : ''} NULL`);
    }
    if(query.assignedTo) {
      qb.andWhere('paper.committeeId = :committeeId', { committeeId: query.assignedTo });
    }
    if(query.studyProgramId || query.domainId || query.forCommittee) {
      qb.leftJoin('enrollment.studyProgram', 'studyProgram');
    }
    if(query.domainId || query.forCommittee) {
      qb.leftJoin('studyProgram.domain', 'domain');
    }
    if(query.forCommittee) {
      const domainIds = await this.dataSource.createQueryBuilder()
        .select('cd.domainId', 'domainId')
        .from('committee_domains', 'cd')
        .where('cd.committeeId = :committeeId', { committeeId: query.forCommittee })
        .getRawMany<{ domainId: number }>();
      
      qb.andWhere('domain.id IN (:...domainIds)', { domainIds: domainIds.map(d => d.domainId) });
      // Equivalated papers are not presented again
      qb.andWhere(`(submission.equivalatedPart IS NULL OR submission.equivalatedPart <> 'paper')`);
    }
    if(query.domainId && !query.studyProgramId && !query.forCommittee) {
      qb.andWhere('domain.id = :domainId', { domainId: query.domainId });
    }
    if(query.studyProgramId) {
      qb.andWhere('studyProgram.id = :studyProgramId', { studyProgramId: query.studyProgramId });
    }
    if(query.search) {
      qb.andWhere(`(
        paper.title LIKE :text
        OR CONCAT(user.firstName, ' ', user.lastName) LIKE :text OR CONCAT(user.lastName, ' ', user.firstName) LIKE :text
        OR CONCAT(teacher.firstName, ' ', teacher.lastName) LIKE :text OR CONCAT(teacher.lastName, ' ', teacher.firstName) LIKE :text
      )`, { text: `%${query.search}%` });
    }
    if(query.studentName) {
      qb.andWhere(
        `(CONCAT(user.firstName, ' ', user.lastName) LIKE :search OR CONCAT(user.lastName, ' ', user.firstName) LIKE :search)`,
        { search: `%${query.studentName}%` },
      );
    }
    return qb;
  }

  async findAll(query: PaperQueryDto): Promise<Paginated<Paper>> {
    const qb = await this._getQueryBuilder(query);
    const count = await qb.getCount();
    if(query.sortBy) {
      const direction = query.sortDirection.toUpperCase() as 'ASC' | 'DESC';
      if(query.sortBy === 'committee') {
        qb.orderBy('committee.name', direction);
      } else if(query.sortBy === 'student' || query.sortBy === 'teacher') {
        const alias = query.sortBy === 'student' ? 'user' : 'teacher';
        qb.orderBy(`${alias}.lastName`, direction).addOrderBy(`${alias}.firstName`, direction);
      } else {
        qb.orderBy(`paper.${query.sortBy}`, direction);
      }
    }
    const rows = await qb.skip(query.offset).take(query.limit).getMany();
    return { rows, count };
  }

  async create(dto: CreatePaperDto, user?: RequestUser) {
    if(user?.type === UserType.Teacher) {
      if(dto.teacherId !== user.id) {
        throw new ForbiddenException();
      }
      const sessionSettings = await this.sessionSettingsService.getSettings();
      if(!sessionSettings.canApply()) {
        throw new BadRequestException(translate('errors.papers.outsideAllocationPeriod'));
      }
    }
    const enrollment = await this.dataSource.getRepository(Enrollment).findOne({
      where: { id: dto.enrollmentId, graduatedAt: IsNull() },
      relations: { 
        user: true,
        studyProgram: { domain: true },
      },
    });
    if(!enrollment) {
      throw new BadRequestException(translate('errors.papers.studentNotFound'));
    }
    if(await this.papersRepository.existsBy({ enrollmentId: enrollment.id, ...await this.getSessionFilter() })) {
      throw new BadRequestException(translate('errors.papers.studentAlreadyAssigned'));
    }
    const teacher = await this.dataSource.getRepository(User).findOneByOrFail({ id: dto.teacherId, roles: HasRole(UserType.Teacher) }).catch(() => {
      throw new BadRequestException(translate('errors.papers.teacherNotFound'));
    });
    const topics = await this.topicsService.findByIds(dto.topicIds);
    return this.dataSource.transaction(async manager => {
      const { title, description } = dto;
      const paper = await this.saveNew({ title, description, topics, enrollment, teacher }, { payload: dto, creationMode: 'manual' }, manager, user);
      await this.mailService.sendPaperCreatedEmail(paper).catch((e) => {
        captureException(e);
      });
      return paper;
    });
  }

  /**
   * Saves a student's paper for the current session. The student is registered at the same time,
   * unless they were already registered with a previous paper.
   */
  async saveNew(
    details: Pick<Paper, 'title' | 'description' | 'topics' | 'enrollment' | 'teacher'>,
    logMeta: Record<string, any>,
    manager: EntityManager,
    user?: RequestUser,
  ): Promise<Paper> {
    const { enrollment } = details;
    const type = enrollment.studyProgram.domain.paperType;
    if(!type) {
      throw new BadRequestException(translate('errors.papers.paperTypeNotSet'));
    }
    const paper = manager.create(Paper, { ...details, type, enrollmentId: enrollment.id });
    const submission = await this.findOrCreateSubmission(enrollment, manager, user);
    Object.assign(submission, {
      isSubmitted: false,
      isValid: null,
      requiredDocuments: await this.requiredDocumentsService.getRequiredDocumentsForPaper(paper, submission.equivalatedPart),
    });
    paper.submission = await manager.save(submission);
    await manager.save(paper);
    await this.loggerService.log({ name: LogName.PaperCreated, paperId: paper.id, meta: logMeta }, { user, manager });
    // Remove all pending applications
    const pendingApplications = await this.findApplicationIds(enrollment.id, IsNull(), manager);
    if(pendingApplications.length > 0) {
      await manager.delete(Application, pendingApplications);
    }
    return paper;
  }

  /** Returns the registration of a student in the current session. */
  async findOrCreateSubmission(enrollment: Enrollment, manager: EntityManager, user?: RequestUser): Promise<Submission> {
    const sessionId = await this.sessionSettingsService.getSessionId();
    const existingSubmission = await manager.findOneBy(Submission, { enrollmentId: enrollment.id, sessionId });
    if(existingSubmission) {
      return existingSubmission;
    }
    const submission = await manager.save(manager.create(Submission, {
      enrollmentId: enrollment.id,
      sessionId,
      isSubmitted: false,
      isValid: null,
      requiredDocuments: [],
    }));
    await this.loggerService.log({ name: LogName.SubmissionCreated, userId: enrollment.userId, submissionId: submission.id }, { user, manager });
    return submission;
  }

  private checkNotEquivalated(paper: Paper) {
    if(paper.submission.equivalatedPart === ExamPart.Paper) {
      throw new BadRequestException(translate('errors.papers.equivalated'));
    }
  }

  private async findApplicationIds(enrollmentId: number, accepted: FindOptionsWhere<Application>['accepted'], manager: EntityManager): Promise<number[]> {
    const applications = await manager.find(Application, {
      select: { id: true },
      where: { enrollmentId, accepted, offer: { sessionId: await this.sessionSettingsService.getSessionId() } },
    });
    return applications.map(({ id }) => id);
  }

  async update(paperId: number, dto: UpdatePaperDto, user?: RequestUser): Promise<{ result: Paper; documentsGenerated?: boolean; }> {
    const paper = await this.findOne(paperId, user);
    if(paper.submission.isValid !== null) {
      throw new BadRequestException(translate('errors.papers.validatedPaperReadOnly'));
    }
    this.checkNotEquivalated(paper);
    if(user?.type === UserType.Student) {
      const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
      const sessionSettings = await this.sessionSettingsService.getSettings();
      const now = Date.now();
      const endDateSecretary = inclusiveDate(sessionSettings.fileSubmissionEndDate);
      if(now > endDateSecretary.getTime()) {
        throw new BadRequestException(translate('errors.papers.submissionDeadlinePassed'));
      }
      if(paper.createdAt.getTime() + SEVEN_DAYS_MS > now && !(now + SEVEN_DAYS_MS >= endDateSecretary.getTime())) {
        throw new BadRequestException(translate('errors.papers.initialModificationRestriction'));
      }
    }
    const topics = await this.topicsService.findByIds(dto.topicIds);
    const teacher = dto.teacherId && dto.teacherId !== paper.teacherId 
      ? await this.dataSource.getRepository(User).findOneByOrFail({ id: dto.teacherId, roles: HasRole(UserType.Teacher) }).catch(() => {
          throw new BadRequestException(translate('errors.papers.teacherNotFound'));
        })
      : null;
    const newPaper = this.papersRepository.create({ 
      ...paper, 
      ...dto,
      topics,
      ...(teacher ? { teacher } : {}),
    });
    return {
      result: await this.dataSource.transaction(async manager => {
        const updatedPaper = await manager.save(newPaper);
        await this.loggerService.log({ 
          name: LogName.PaperUpdated,
          paperId: paper.id,
          meta: {
            payload: dto,
            changedFields: deepDiff(dto, { ...paper, topicIds: paper.topics.map(t => t.id) }),
          }
        }, { user, manager });
        return updatedPaper;
      }),
      documentsGenerated: (newPaper.title != paper.title || !!teacher) && (await this.documentsService.generatePaperDocuments(newPaper.id)).length > 0,
    };
  }

  /** Generates the registration documents from the student's current details, replacing outdated ones. */
  async generateDocuments(paperId: number, user?: RequestUser): Promise<Paper> {
    const paper = await this.findOne(paperId, user);
    if(paper.submission.isValid !== null) {
      throw new BadRequestException(translate('errors.papers.validatedPaperReadOnly'));
    }
    if(user?.type === UserType.Student && !await this.sessionSettingsService.canUploadSecretaryFiles()) {
      // As a last resort, check if there are reupload requests for the generated documents
      const requests = await this.dataSource.getRepository(DocumentReuploadRequest).find({
        where: { submissionId: paper.submissionId, documentName: In(['sign_up_form', 'liquidation_form']) },
      });
      if(!requests.some(request => request.isActive())) {
        throw new BadRequestException(translate('errors.documents.outsideModificationPeriod'));
      }
    }
    const missingDetails = getMissingUserDetails(paper.enrollment.user);
    if(missingDetails.length > 0) {
      throw new BadRequestException(translate('errors.documents.missingUserDetails', {
        details: missingDetails.map(detail => translate(`common.property.${detail}`)).join(', '),
      }));
    }
    await this.requiredDocumentsService.updateRequiredDocumentsForPaper(paperId);
    await this.documentsService.generatePaperDocuments(paperId);
    return this.findOne(paperId);
  }

  /** Removes the paper from its committee. */
  async unassign(paper: Paper, manager: EntityManager, user?: RequestUser) {
    if(paper.committee) {
      await this.loggerService.log({ name: LogName.PaperUnassigned, paperId: paper.id, meta: { fromCommitteeId: paper.committee.id } }, { user, manager });
    }
    paper.committee = null;
    paper.scheduledGrading = null;
    await manager.update(Paper, paper.id, { committee: null, scheduledGrading: null });
  }

  async unsubmit({ submission, enrollment }: Paper, manager: EntityManager, user?: RequestUser) {
    if(!submission.isSubmitted) return;
    submission.isSubmitted = false;
    await manager.update(Submission, submission.id, { isSubmitted: false });
    await this.loggerService.log({ name: LogName.SubmissionUnsubmitted, userId: enrollment.userId, submissionId: submission.id }, { user, manager });
  }

  /** Removes a paper. The student stays registered, so that the documents that are still useful are kept for their next paper. */
  async delete(paperId: number, user: RequestUser): Promise<void> {
    const paper = await this.findOne(paperId, user);
    if(user.type !== 'admin' && user.type !== 'secretary' && paper.teacherId !== user.id) {
      throw new ForbiddenException();
    }
    this.checkNotEquivalated(paper);
    await this.dataSource.transaction(async manager => {
      await this.unassign(paper, manager, user);
      await this.unsubmit(paper, manager, user);
      await manager.update(Submission, paper.submissionId, { isValid: null });
      await this.documentsService.removePaperDocuments(paper, manager, user);
      await manager.softDelete(Paper, paper.id);
      await this.loggerService.log({ name: LogName.PaperDeleted, submissionId: paper.submissionId, paperId: paper.id }, { user, manager });
      // Update application (if any) to declined so the student cannot re-apply
      const acceptedApplications = await this.findApplicationIds(paper.enrollmentId, true, manager);
      if(acceptedApplications.length > 0) {
        await manager.update(Application, acceptedApplications, { accepted: false });
      }
    });
    await this.mailService.sendPaperRemovedEmail(paper.enrollment.user, paper.teacher).catch((e) => {
      captureException(e);
    });
  }
}
