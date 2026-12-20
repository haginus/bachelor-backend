import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { captureException } from "@sentry/nestjs";
import { DataSource, EntityManager, In, IsNull, Not, Repository } from "typeorm";
import { LoggerService } from "../../common/services/logger.service";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { translate } from "../../i18n/translate";
import { EquivalationStatus } from "../../lib/enums/equivalation-status.enum";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { LogName } from "../../lib/enums/log-name.enum";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { Paginated } from "../../lib/interfaces/paginated.interface";
import { MailService } from "../../mail/mail.service";
import { Paper } from "../../papers/entities/paper.entity";
import { DocumentsService } from "../../papers/services/documents.service";
import { PapersService } from "../../papers/services/papers.service";
import { RequiredDocumentsService } from "../../papers/services/required-documents.service";
import { Enrollment } from "../../users/entities/enrollment.entity";
import { AddEquivalationDto, CreateEquivalationRequestDto, EquivalationRequestQueryDto, RejectEquivalationRequestDto } from "../dto/equivalation-request.dto";
import { EquivalationRequest } from "../entities/equivalation-request.entity";
import { PaperGrade } from "../entities/paper-grade.entity";
import { Submission } from "../entities/submission.entity";
import { WrittenExamGrade } from "../entities/written-exam-grade.entity";
import { PART_PASS_GRADE } from "../exam-result";

@Injectable()
export class EquivalationRequestsService {

  constructor(
    @InjectRepository(EquivalationRequest) private readonly requestsRepository: Repository<EquivalationRequest>,
    private readonly dataSource: DataSource,
    private readonly sessionSettingsService: SessionSettingsService,
    private readonly papersService: PapersService,
    private readonly documentsService: DocumentsService,
    private readonly requiredDocumentsService: RequiredDocumentsService,
    private readonly mailService: MailService,
    private readonly loggerService: LoggerService,
  ) {}

  async findAll(query: EquivalationRequestQueryDto): Promise<Paginated<EquivalationRequest>> {
    const qb = this.requestsRepository.createQueryBuilder('request')
      .innerJoinAndSelect('request.submission', 'submission', 'submission.sessionId = :sessionId', {
        sessionId: await this.sessionSettingsService.getSessionId(),
      })
      .innerJoinAndSelect('submission.enrollment', 'enrollment')
      .innerJoinAndSelect('enrollment.user', 'user')
      .innerJoinAndSelect('enrollment.studyProgram', 'studyProgram')
      .innerJoinAndSelect('studyProgram.domain', 'domain')
      .leftJoinAndSelect('request.reviewedBy', 'reviewedBy');
    if(query.status) {
      qb.andWhere('request.status = :status', { status: query.status });
    }
    if(query.part) {
      qb.andWhere('request.part = :part', { part: query.part });
    }
    if(query.search) {
      qb.andWhere(
        `(CONCAT(user.firstName, ' ', user.lastName) LIKE :search OR CONCAT(user.lastName, ' ', user.firstName) LIKE :search)`,
        { search: `%${query.search}%` },
      );
    }
    const direction = query.sortDirection.toUpperCase() as 'ASC' | 'DESC';
    if(query.sortBy === 'student') {
      qb.orderBy('user.lastName', direction).addOrderBy('user.firstName', direction);
    } else {
      qb.orderBy(`request.${query.sortBy}`, direction);
    }
    const [rows, count] = await qb.addOrderBy('request.id', 'DESC').take(query.limit).skip(query.offset).getManyAndCount();
    return { rows, count };
  }

  /** Lists the requests of a student in the current session, starting with the latest one. */
  async findAllByEnrollment(enrollmentId: number): Promise<EquivalationRequest[]> {
    return this.requestsRepository.find({
      where: { submission: { enrollmentId, sessionId: await this.sessionSettingsService.getSessionId() } },
      order: { id: 'DESC' },
    });
  }

  private async findOne(id: number): Promise<EquivalationRequest> {
    const request = await this.requestsRepository.findOne({
      where: { id, submission: { sessionId: await this.sessionSettingsService.getSessionId() } },
      relations: {
        submission: {
          enrollment: { user: true, studyProgram: { domain: true } },
        },
      },
    });
    if(!request) {
      throw new NotFoundException();
    }
    return request;
  }

  private async findEnrollment(id: number): Promise<Enrollment> {
    const enrollment = await this.dataSource.getRepository(Enrollment).findOne({
      where: { id },
      relations: { user: true, studyProgram: { domain: true } },
    });
    if(!enrollment) {
      throw new NotFoundException();
    }
    if(enrollment.graduatedAt) {
      throw new BadRequestException(translate('errors.equivalations.graduated'));
    }
    if(!enrollment.studyProgram.domain.hasWrittenExam) {
      throw new BadRequestException(translate('errors.equivalations.notApplicable'));
    }
    return enrollment;
  }

  async create({ part, sourceSubmissionId }: CreateEquivalationRequestDto, user: RequestUser): Promise<EquivalationRequest> {
    const settings = await this.sessionSettingsService.getSettings();
    if(!settings.canRequestEquivalation()) {
      throw new BadRequestException(translate('errors.equivalations.deadlinePassed'));
    }
    const enrollment = await this.findEnrollment(user.enrollmentId!);
    const { session, result } = await this.findSource(sourceSubmissionId, enrollment.id);
    const grade = part === ExamPart.Paper ? result!.paperGrade : result!.writtenExamGrade;
    // A grade that was already equivalated has to be requested from the session in which it was given
    if(!result!.hasWrittenExam || grade === null || grade < PART_PASS_GRADE || result!.equivalatedPart === part) {
      throw new BadRequestException(translate('errors.equivalations.partNotPassed'));
    }
    return this.dataSource.transaction(async manager => {
      const submission = await this.lockSubmission(enrollment, manager, user);
      if(submission.isValid !== null) {
        throw new BadRequestException(translate('errors.equivalations.registrationValidated'));
      }
      await this.checkNotGraded(submission.id, part, manager);
      return this.saveNew({ submission, part, grade, sourceSubmissionId, sourceSessionName: session.sessionName }, manager, user);
    });
  }

  private async findSource(id: number, enrollmentId: number): Promise<Submission> {
    const source = await this.dataSource.getRepository(Submission).findOne({
      where: { id, enrollmentId, result: { submissionId: Not(IsNull()) } },
      relations: { result: true, session: true },
    });
    if(!source) {
      throw new NotFoundException();
    }
    return source;
  }

  /** Adds a grade from a session that is not in the platform. It does not have to be reviewed. */
  async add({ enrollmentId, part, grade, sourceSessionName }: AddEquivalationDto, user: RequestUser): Promise<EquivalationRequest> {
    const enrollment = await this.findEnrollment(enrollmentId);
    const { id } = await this.dataSource.transaction(async manager => {
      const submission = await this.lockSubmission(enrollment, manager, user);
      const request = await this.saveNew({ submission, part, grade, sourceSubmissionId: null, sourceSessionName }, manager, user);
      await this.apply(request, submission, manager, user);
      return request;
    });
    return this.finishReview(id);
  }

  private async saveNew(details: Partial<EquivalationRequest> & { submission: Submission }, manager: EntityManager, user: RequestUser) {
    const { submission, part, grade, sourceSessionName } = details;
    const hasOtherRequest = await manager.existsBy(EquivalationRequest, {
      submissionId: submission.id,
      status: In([EquivalationStatus.Pending, EquivalationStatus.Approved]),
    });
    // With both parts, the student would fail again
    if(hasOtherRequest) {
      throw new BadRequestException(translate('errors.equivalations.alreadyRequested'));
    }
    const { submission: _, ...fields } = details;
    const request = await manager.save(manager.create(EquivalationRequest, { ...fields, submissionId: submission.id, status: EquivalationStatus.Pending }));
    await this.log(LogName.EquivalationRequested, request, submission, manager, user, { part, grade, sourceSessionName });
    return request;
  }

  /** Students can give up on a request until it is reviewed. */
  async cancel(id: number, user: RequestUser): Promise<void> {
    const { submission } = await this.findOne(id);
    if(submission.enrollmentId !== user.enrollmentId) {
      throw new ForbiddenException();
    }
    await this.changeStatus(id, EquivalationStatus.Pending, async (request, submission, manager) => {
      await manager.update(EquivalationRequest, id, { status: EquivalationStatus.Cancelled });
      await this.log(LogName.EquivalationCancelled, request, submission, manager, user);
    });
  }

  async approve(id: number, user: RequestUser): Promise<EquivalationRequest> {
    await this.changeStatus(id, EquivalationStatus.Pending, (request, submission, manager) => this.apply(request, submission, manager, user));
    return this.finishReview(id);
  }

  async reject(id: number, { comment }: RejectEquivalationRequestDto, user: RequestUser): Promise<EquivalationRequest> {
    await this.changeStatus(id, EquivalationStatus.Pending, async (request, submission, manager) => {
      await manager.update(EquivalationRequest, id, {
        status: EquivalationStatus.Rejected,
        comment: comment || null,
        reviewedById: user.id,
        reviewedAt: new Date(),
      });
      await this.log(LogName.EquivalationRejected, request, submission, manager, user, { comment });
    });
    return this.finishReview(id);
  }

  /** The request can be reviewed again. Grades that were added by staff are removed instead. */
  async undoApproval(id: number, user: RequestUser): Promise<EquivalationRequest> {
    await this.changeStatus(id, EquivalationStatus.Approved, async (request, submission, manager) => {
      if(request.part === ExamPart.Paper) {
        this.checkNotValidated(submission);
      }
      await manager.update(Submission, submission.id, { equivalatedPart: null, equivalatedGrade: null });
      await manager.update(EquivalationRequest, id, {
        status: request.sourceSubmissionId ? EquivalationStatus.Pending : EquivalationStatus.Cancelled,
        reviewedById: null,
        reviewedAt: null,
      });
      await this.updateRequiredDocuments(submission.id, null, manager);
      await this.log(LogName.EquivalationUndone, request, submission, manager, user);
    });
    return this.finishReview(id);
  }

  /** Only one change is made at a time for a submission, so a request cannot be reviewed twice. */
  private async changeStatus(
    id: number,
    expectedStatus: EquivalationStatus,
    change: (request: EquivalationRequest, submission: Submission, manager: EntityManager) => Promise<void>,
  ) {
    const { submission: { enrollment, id: submissionId } } = await this.findOne(id);
    await this.dataSource.transaction(async manager => {
      const submission = await manager.findOneOrFail(Submission, { where: { id: submissionId }, lock: { mode: 'pessimistic_write' } });
      submission.enrollment = enrollment;
      const request = await manager.findOneByOrFail(EquivalationRequest, { id });
      if(request.status !== expectedStatus) {
        throw new BadRequestException(translate('errors.equivalations.alreadyReviewed'));
      }
      await change(request, submission, manager);
    });
  }

  private async lockSubmission(enrollment: Enrollment, manager: EntityManager, user: RequestUser): Promise<Submission> {
    const { id } = await this.papersService.findOrCreateSubmission(enrollment, manager, user);
    const submission = await manager.findOneOrFail(Submission, { where: { id }, lock: { mode: 'pessimistic_write' } });
    submission.enrollment = enrollment;
    return submission;
  }

  /** Copies the grade to the submission. */
  private async apply(request: EquivalationRequest, submission: Submission, manager: EntityManager, user: RequestUser) {
    const { id, part, grade } = request;
    await this.checkNotGraded(submission.id, part, manager);
    if(part === ExamPart.Paper) {
      this.checkNotValidated(submission);
      await this.applyPaper(request, submission, manager, user);
    }
    await manager.update(Submission, submission.id, { equivalatedPart: part, equivalatedGrade: grade });
    await this.updateRequiredDocuments(submission.id, part, manager);
    await manager.update(EquivalationRequest, id, { status: EquivalationStatus.Approved, comment: null, reviewedById: user.id, reviewedAt: new Date() });
    await this.log(LogName.EquivalationApproved, request, submission, manager, user, { part, grade });
  }

  /** The student registers with the paper that received the grade. It is not presented again. */
  private async applyPaper(request: EquivalationRequest, submission: Submission, manager: EntityManager, user: RequestUser) {
    const relations = { topics: true, committee: true, submission: true, teacher: true } as const;
    const currentPaper = await manager.findOne(Paper, { where: { submissionId: submission.id }, relations });
    const sourcePaper = request.sourceSubmissionId
      ? await manager.findOne(Paper, { where: { submissionId: request.sourceSubmissionId }, relations })
      : currentPaper;
    if(!sourcePaper) {
      throw new BadRequestException(translate('errors.equivalations.paperRequired'));
    }
    const { title, description, topics, teacher } = sourcePaper;
    if(!currentPaper) {
      await this.papersService.saveNew({ title, description, topics, teacher, enrollment: submission.enrollment }, { creationMode: 'equivalation' }, manager, user);
      return;
    }
    await this.papersService.unassign(currentPaper, manager, user);
    await this.documentsService.removePaperDocuments(currentPaper, manager, user, { keepSignUpForm: true });
    if(sourcePaper.id !== currentPaper.id) {
      await manager.save(Paper, { id: currentPaper.id, title, description, topics, teacher });
    }
  }

  private checkNotValidated(submission: Submission) {
    if(submission.isValid !== null) {
      throw new BadRequestException(translate('errors.equivalations.undoValidationFirst'));
    }
  }

  private async checkNotGraded(submissionId: number, part: ExamPart, manager: EntityManager) {
    const isGraded = part === ExamPart.Paper
      ? await manager.existsBy(PaperGrade, { paper: { submissionId } })
      : await manager.existsBy(WrittenExamGrade, { submissionId });
    if(isGraded) {
      throw new BadRequestException(translate('errors.equivalations.alreadyGraded'));
    }
  }

  /** The files of an equivalated paper stay in the session in which it was graded, so they are not required again. */
  private async updateRequiredDocuments(submissionId: number, equivalatedPart: ExamPart | null, manager: EntityManager) {
    const paper = await manager.findOne(Paper, { where: { submissionId }, relations: { enrollment: { user: true } } });
    if(!paper) return;
    const requiredDocuments = await this.requiredDocumentsService.getRequiredDocumentsForPaper(paper, equivalatedPart);
    await manager.update(Submission, submissionId, { requiredDocuments });
  }

  /** Tells the student what changed. */
  private async finishReview(id: number): Promise<EquivalationRequest> {
    const request = await this.findOne(id);
    if(request.status === EquivalationStatus.Approved && request.part === ExamPart.Paper) {
      await this.refreshDocuments(request.submissionId);
    }
    await this.mailService.sendEquivalationReviewedEmail(request.submission.enrollment.user, request).catch((error) => {
      captureException(error);
    });
    return request;
  }

  /** The documents that were already generated may contain the title of another paper. */
  private async refreshDocuments(submissionId: number) {
    const paper = await this.dataSource.getRepository(Paper).findOneBy({ submissionId });
    if(paper && await this.documentsService.exists(submissionId, 'sign_up_form')) {
      await this.documentsService.generatePaperDocuments(paper.id);
    }
  }

  private async log(name: LogName, request: EquivalationRequest, submission: Submission, manager: EntityManager, user: RequestUser, details: Record<string, any> = {}) {
    await this.loggerService.log({
      name,
      userId: submission.enrollment.userId,
      submissionId: submission.id,
      meta: { equivalationRequestId: request.id, ...details },
    }, { user, manager });
  }

}
