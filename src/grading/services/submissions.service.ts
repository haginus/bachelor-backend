import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Submission } from "../entities/submission.entity";
import { DataSource, IsNull, Not, Repository } from "typeorm";
import { plainToInstance } from "class-transformer";
import { SessionResultDto } from "../dto/session-result.dto";
import { SubmissionQueryDto } from "../dto/submission-query.dto";
import { Paginated } from "../../lib/interfaces/paginated.interface";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { UserType } from "../../lib/enums/user-type.enum";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { LoggerService } from "../../common/services/logger.service";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { LogName } from "../../lib/enums/log-name.enum";
import { DocumentsService } from "../../papers/services/documents.service";
import { translate, translateString } from "../../i18n/translate";
import { PapersService } from "../../papers/services/papers.service";
import { DocumentGenerationService } from "../../document-generation/services/document-generation.service";
import { Enrollment } from "../../users/entities/enrollment.entity";
import { ValidateSubmissionDto } from "../dto/submission-overview.dto";

/** For queries in which the domain is joined */
const TAKES_WRITTEN_EXAM_SQL = `domain.hasWrittenExam = 1 AND (submission.equivalatedPart IS NULL OR submission.equivalatedPart <> 'written_exam')`;

@Injectable()
export class SubmissionsService {
 
  constructor(
    @InjectRepository(Submission) private readonly submissionsRepository: Repository<Submission>,
    private readonly dataSource: DataSource,
    private readonly documentsService: DocumentsService,
    private readonly papersService: PapersService,
    private readonly documentGenerationService: DocumentGenerationService,
    private readonly loggerService: LoggerService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  private async getQueryBuilder() {
    return this.submissionsRepository.createQueryBuilder('submission')
      .where('submission.sessionId = :sessionId', { sessionId: await this.sessionSettingsService.getSessionId() })
      .leftJoinAndSelect('submission.enrollment', 'enrollment')
      .leftJoinAndSelect('enrollment.user', 'user')
      .leftJoinAndSelect('enrollment.studyProgram', 'studyProgram')
      .leftJoinAndSelect('studyProgram.domain', 'domain')
      .leftJoinAndSelect('submission.paper', 'paper')
      .leftJoinAndSelect('submission.writtenExamGrade', 'writtenExamGrade')
  }

  async findAll(query: SubmissionQueryDto): Promise<Paginated<Submission>> {
    const qb = await this.getQueryBuilder();
    if(query.isSubmitted !== undefined) {
      qb.andWhere('submission.isSubmitted = :isSubmitted', { isSubmitted: query.isSubmitted });
    }
    if(query.hasWrittenExam !== undefined) {
      // Students whose written exam was equivalated do not take it again
      qb.andWhere(`${query.hasWrittenExam ? '' : 'NOT '}(${TAKES_WRITTEN_EXAM_SQL})`);
    }
    if(query.writtenExamState) {
      if(query.writtenExamState === 'graded') {
        qb.andWhere('writtenExamGrade.submissionId IS NOT NULL');
      } else if(query.writtenExamState === 'absent') {
        qb.andWhere('writtenExamGrade.initialGrade = 0');
      } else if(query.writtenExamState === 'not_graded') {
        qb.andWhere('writtenExamGrade.submissionId IS NULL');
      } else if(query.writtenExamState === 'disputed') {
        qb.andWhere('writtenExamGrade.isDisputed = :isDisputed', { isDisputed: true });
      }
    }
    if(query.domainId) {
      qb.andWhere('domain.id = :domainId', { domainId: query.domainId });
    }
    if(query.studentName) {
      qb.andWhere(
        `(CONCAT(user.firstName, ' ', user.lastName) LIKE :search OR CONCAT(user.lastName, ' ', user.firstName) LIKE :search)`,
        { search: `%${query.studentName}%` },
      );
    }
    const count = await qb.getCount();
    qb.take(query.limit).skip(query.offset);
    switch(query.sortBy) {
      case 'student.fullName':
        qb.orderBy('user.lastName', query.sortDirection.toLocaleUpperCase() as any).addOrderBy('user.firstName', query.sortDirection.toLocaleUpperCase() as any);
        break;
      case 'student.domain.name':
        qb.orderBy('domain.name', query.sortDirection.toLocaleUpperCase() as any);
        break;
      case 'writtenExamGrade.initialGrade':
      case 'writtenExamGrade.disputeGrade':
        qb.orderBy(`writtenExamGrade.${query.sortBy.split('.')[1]}`, query.sortDirection.toLocaleUpperCase() as any);
        break;
      case 'writtenExamGrade.finalGrade':
        qb.addSelect('GREATEST(COALESCE(writtenExamGrade.disputeGrade, 0), writtenExamGrade.initialGrade, 0)', '_finalGrade');
        qb.orderBy('_finalGrade', query.sortDirection.toLocaleUpperCase() as any);
        break;
      default:
        qb.orderBy(`submission.${query.sortBy}`, query.sortDirection.toLocaleUpperCase() as any);
    }
    const rows = await qb.getMany();
    return { count, rows };
  }

  async findOne(id: number, user?: RequestUser): Promise<Submission> {
    const qb = await this.getQueryBuilder();
    qb.andWhere('submission.id = :id', { id });
    const submission = await qb.getOne();
    if(!submission) {
      throw new NotFoundException();
    }
    if(user?.type === UserType.Student && submission.enrollmentId !== user.enrollmentId) {
      throw new ForbiddenException();
    }
    if(user?.type === UserType.Teacher && submission.paper?.teacherId !== user.id) {
      throw new ForbiddenException();
    }
    return submission;
  }

  async findOneByEnrollment(enrollmentId: number): Promise<Submission> {
    const qb = await this.getQueryBuilder();
    qb.andWhere('enrollment.id = :enrollmentId', { enrollmentId });
    const submission = await qb.getOne();
    if(!submission) {
      throw new NotFoundException();
    }
    return submission;
  }

  /** How a student did in the closed sessions that they took part in, starting with the latest one. */
  async findResults(enrollmentId: number): Promise<SessionResultDto[]> {
    const submissions = await this.submissionsRepository.find({
      where: { enrollmentId, result: { submissionId: Not(IsNull()) } },
      relations: { session: true, result: true, paper: { teacher: true } },
      order: { sessionId: 'DESC' },
    });
    return submissions.map(({ id, session, result, paper }) => plainToInstance(SessionResultDto, {
      ...result,
      submissionId: id,
      sessionName: session.sessionName,
      closedAt: session.closedAt,
      paper: paper && { title: paper.title, type: paper.type, teacherName: paper.teacher?.fullName },
    }, { excludeExtraneousValues: true }));
  }

  async exportCsv(): Promise<Buffer> {
    const qb = await this.getQueryBuilder();
    qb.andWhere('submission.isSubmitted = 1');
    qb.andWhere(TAKES_WRITTEN_EXAM_SQL);
    qb.addOrderBy('domain.name', 'ASC').addOrderBy('user.lastName', 'ASC').addOrderBy('user.firstName', 'ASC');
    const submissions = await qb.getMany();
    const header = ['ID înscriere', 'Număr matricol', 'Nume student', 'Domeniu', 'Notă inițială', 'Notă contestație'];
    const rows = submissions.map(s => [
      s.id,
      s.enrollment.enrollmentNumber.trim(),
      `${s.enrollment.user.fullName}`,
      s.enrollment.studyProgram.domain.name,
      s.writtenExamGrade ? s.writtenExamGrade.initialGrade : '',
      s.writtenExamGrade?.disputeGrade || '',
    ]);
    const csvContent = [header, ...rows].map(e => e.join(',')).join('\n');
    return Buffer.from(csvContent, 'utf-8');
  }

  async getStats(): Promise<{ totalWithWrittenExam: number; notGraded: number; initiallyGraded: number; disputed: number; disputeGraded: number; }> {
    const qb = this.submissionsRepository.createQueryBuilder('submission')
      .leftJoin('submission.enrollment', 'enrollment')
      .leftJoin('enrollment.studyProgram', 'studyProgram')
      .leftJoin('studyProgram.domain', 'domain')
      .leftJoin('submission.writtenExamGrade', 'writtenExamGrade')
      .where('submission.sessionId = :sessionId', { sessionId: await this.sessionSettingsService.getSessionId() })
      .andWhere('submission.isSubmitted = :isSubmitted', { isSubmitted: true })
      .andWhere(TAKES_WRITTEN_EXAM_SQL)
      .select('sum(domain.hasWrittenExam)', 'totalWithWrittenExam')
      .addSelect('sum(CASE WHEN writtenExamGrade.submissionId IS NULL THEN 1 ELSE 0 END)', 'notGraded')
      .addSelect('sum(CASE WHEN writtenExamGrade.submissionId IS NOT NULL THEN 1 ELSE 0 END)', 'initiallyGraded')
      .addSelect('sum(CASE WHEN writtenExamGrade.isDisputed = 1 THEN 1 ELSE 0 END)', 'disputed')
      .addSelect('sum(CASE WHEN writtenExamGrade.isDisputed = 1 AND writtenExamGrade.disputeGrade IS NOT NULL THEN 1 ELSE 0 END)', 'disputeGraded')
    const stats = await qb.getRawOne();
    Object.keys(stats).forEach(key => stats[key] = parseInt(stats[key], 10));
    return stats;
  }

  async submit(id: number, user?: RequestUser): Promise<Submission> {
    if(user?.type === UserType.Teacher) {
      throw new ForbiddenException();
    }
    const submission = await this.findOne(id, user);
    if(submission.isSubmitted) {
      throw new BadRequestException(translate('errors.submissions.alreadyRegistered'));
    }
    if(!submission.paper) {
      throw new BadRequestException(translate('errors.papers.notFound'));
    }
    if(user?.type === UserType.Student) {
      const session = await this.sessionSettingsService.getSettings();
      if(!session.canRegister(submission.enrollment.promotionYear)) {
        throw new BadRequestException(translate('errors.submissions.notFinalYear', { promotion: session.currentPromotion }));
      }
      if(!await this.documentsService.exists(submission.id, 'sign_up_form', 'signed')) {
        throw new BadRequestException(translate('errors.submissions.signedFormRequired'));
      }
      if(submission.equivalatedPart !== ExamPart.Paper && !await this.documentsService.exists(submission.id, 'paper')) {
        throw new BadRequestException(translate('errors.submissions.thesisUploadRequired'));
      }
    }
    submission.isSubmitted = true;
    return this.dataSource.transaction(async manager => {
      const result = await manager.save(submission);
      await this.loggerService.log({
        name: LogName.SubmissionSubmitted,
        userId: submission.enrollment.userId,
        submissionId: submission.id,
      }, { user, manager });
      return result;
    });
  }

  async unsubmit(id: number, user?: RequestUser): Promise<Submission> {
    const submission = await this.findOne(id, user);
    if(!submission.isSubmitted) {
      throw new BadRequestException(translate('errors.submissions.notRegistered'));
    }
    submission.isSubmitted = false;
    return this.dataSource.transaction(async manager => {
      const result = await manager.save(submission);
      await this.loggerService.log({
        name: LogName.SubmissionUnsubmitted,
        userId: submission.enrollment.userId,
        submissionId: submission.id,
      }, { user, manager });
      return result;
    });
  }

  /** Accepts or rejects the registration of a student, after its documents were checked. */
  async validate(id: number, dto: ValidateSubmissionDto, user?: RequestUser): Promise<Submission> {
    const paper = await this.papersService.findOneBySubmission(id);
    const { submission } = paper;
    if(!submission.isSubmitted) {
      throw new BadRequestException(translate('errors.submissions.notRegistered'));
    }
    if(submission.isValid !== null) {
      throw new BadRequestException(translate('errors.submissions.alreadyValidated'));
    }
    if(dto.isValid) {
      const generalAverage = dto.generalAverage || paper.enrollment.generalAverage;
      if(!generalAverage || generalAverage < 5) {
        throw new BadRequestException(translate('errors.submissions.insufficientAverage'));
      }
      if(!dto.ignoreRequiredDocuments) {
        const missingDocuments = submission.getMissingRequiredDocuments().filter(document => document.uploadBy === 'student');
        if(missingDocuments.length > 0) {
          throw new BadRequestException(translate('errors.submissions.missingRequiredDocuments', { documents: missingDocuments.map(d => translateString(d.title)).join(', ') }));
        }
      }
      const signUpForm = submission.documents.find(document => document.name === 'sign_up_form' && document.type === 'signed');
      return this.dataSource.transaction(async manager => {
        submission.isValid = true;
        await manager.update(Submission, submission.id, { isValid: true });
        await this.loggerService.log({ name: LogName.PaperValidated, submissionId: submission.id, paperId: paper.id }, { user, manager });
        if(dto.generalAverage && dto.generalAverage !== paper.enrollment.generalAverage) {
          paper.enrollment.generalAverage = generalAverage;
          await manager.update(Enrollment, paper.enrollmentId, { generalAverage });
          await this.loggerService.log({ 
            name: LogName.UserUpdated,
            userId: paper.enrollment.userId,
            meta: {
              enrollmentId: paper.enrollmentId,
              changedFields: { generalAverage },
            }
          }, { user, manager });
        }
        if(signUpForm) {
          const generationProps = await this.documentGenerationService.getStudentDocumentGenerationProps(paper.id, paper.enrollment.userId, manager);
          const documentContent = await this.documentGenerationService.generatePaperDocument('sign_up_form', generationProps);
          await this.documentsService.updateDocumentContent(signUpForm, paper.id, documentContent, manager);
        }
        return submission;
      });
    } else {
      return this.dataSource.transaction(async manager => {
        await this.papersService.unassign(paper, manager, user);
        await this.papersService.unsubmit(paper, manager, user);
        submission.isValid = false;
        await manager.update(Submission, submission.id, { isValid: false });
        await this.loggerService.log({ name: LogName.PaperInvalidated, submissionId: submission.id, paperId: paper.id }, { user, manager });
        return submission;
      });
    }
  }

  async undoValidation(id: number, user?: RequestUser): Promise<Submission> {
    const paper = await this.papersService.findOneBySubmission(id);
    const { submission } = paper;
    if(submission.isValid === null) {
      throw new BadRequestException(translate('errors.submissions.notValidated'));
    }
    return this.dataSource.transaction(async manager => {
      submission.isValid = null;
      await manager.update(Submission, submission.id, { isValid: null });
      await this.loggerService.log({ name: LogName.PaperCancelledValidation, submissionId: submission.id, paperId: paper.id }, { user, manager });
      return submission;
    });
  }

}
