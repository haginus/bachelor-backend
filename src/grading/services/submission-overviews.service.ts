import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository, SelectQueryBuilder } from "typeorm";
import { ExamSession } from "../../common/entities/exam-session.entity";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { DocumentGenerationService } from "../../document-generation/services/document-generation.service";
import { translate } from "../../i18n/translate";
import { EquivalationStatus } from "../../lib/enums/equivalation-status.enum";
import { Paginated } from "../../lib/interfaces/paginated.interface";
import { Document } from "../../papers/entities/document.entity";
import { ExamProgress, ExamStatus, SubmissionDetails, SubmissionDocumentsArchiveQueryDto, SubmissionOverview, SubmissionOverviewFiltersDto, SubmissionOverviewQueryDto, SubmissionStatus } from "../dto/submission-overview.dto";
import { Committee } from "../entities/committee.entity";
import { EquivalationRequest } from "../entities/equivalation-request.entity";
import { Submission } from "../entities/submission.entity";
import { AVERAGE_PASS_GRADE, PART_PASS_GRADE } from "../exam-result";
import { SubmissionsService } from "./submissions.service";

/** The registrations of a session, along with how the students did. Only for staff. */
@Injectable()
export class SubmissionOverviewsService {

  constructor(
    @InjectRepository(Submission) private readonly submissionsRepository: Repository<Submission>,
    private readonly dataSource: DataSource,
    private readonly sessionSettingsService: SessionSettingsService,
    private readonly submissionsService: SubmissionsService,
    private readonly documentGenerationService: DocumentGenerationService,
  ) {}

  async findAll(query: SubmissionOverviewQueryDto): Promise<Paginated<SubmissionOverview>> {
    const session = await this.sessionSettingsService.getSettings();
    const qb = this.getQueryBuilder(session, query);
    const count = await qb.getCount();
    const direction = query.sortDirection.toUpperCase() as 'ASC' | 'DESC';
    if(query.sortBy === 'student') {
      qb.orderBy('user.lastName', direction).addOrderBy('user.firstName', direction);
    } else {
      qb.orderBy(query.sortBy === 'id' ? 'submission.id' : `exam_${query.sortBy}`, direction);
    }
    // Every relation has a single row, so the limit can be applied to the joined ones
    qb.addOrderBy('submission.id').limit(query.limit).offset(query.offset);
    return { rows: await this.getRows(qb), count };
  }

  async findOne(id: number): Promise<SubmissionDetails> {
    const session = await this.sessionSettingsService.getSettings();
    const qb = this.getQueryBuilder(session).andWhere('submission.id = :id', { id });
    const [overview] = await this.getRows(qb);
    if(!overview) {
      throw new NotFoundException();
    }
    const submission = await this.submissionsRepository.findOneOrFail({
      where: { id },
      relations: {
        enrollment: { user: true, studyProgram: { domain: true } },
        paper: {
          teacher: { profile: true },
          topics: true,
          grades: { committeeMember: { teacher: true } },
        },
        documents: true,
        documentReuploadRequests: true,
        writtenExamGrade: true,
      },
    });
    if(submission.paper) {
      submission.paper.committee = submission.paper.committeeId ? await this.dataSource.getRepository(Committee).findOne({
        where: { id: submission.paper.committeeId },
        relations: { members: { teacher: true }, activityDays: true },
      }) : null;
    }
    const equivalation = submission.equivalatedPart && await this.dataSource.getRepository(EquivalationRequest).findOneBy({
      submissionId: id,
      status: EquivalationStatus.Approved,
    });
    const results = await this.submissionsService.findResults(submission.enrollmentId);
    const { status, exam, hasMissingDocuments } = overview;
    return Object.assign(submission, {
      status,
      exam,
      hasMissingDocuments,
      writtenExamDate: session.writtenExamDate,
      equivalatedFrom: equivalation ? equivalation.sourceSessionName : null,
      otherResults: results.filter(result => result.submissionId !== id),
    });
  }

  async exportDocumentsArchive({ filters, documentNames, groupStrategy }: SubmissionDocumentsArchiveQueryDto): Promise<Buffer> {
    const session = await this.sessionSettingsService.getSettings();
    const submissions = await this.getQueryBuilder(session, filters).getMany();
    const paperIds = submissions.map(({ paper }) => paper?.id).filter(id => id !== undefined);
    if(paperIds.length === 0) {
      throw new BadRequestException(translate('errors.documents.noneForSelectedPapers'));
    }
    return this.documentGenerationService.generatePaperDocumentsArchive(paperIds, { documentNames, groupStrategy });
  }

  private getQueryBuilder(session: ExamSession, filters?: SubmissionOverviewFiltersDto): SelectQueryBuilder<Submission> {
    const qb = this.submissionsRepository.createQueryBuilder('submission')
      .innerJoinAndSelect('submission.enrollment', 'enrollment')
      .innerJoinAndSelect('enrollment.user', 'user')
      .innerJoinAndSelect('enrollment.studyProgram', 'studyProgram')
      .innerJoinAndSelect('studyProgram.domain', 'domain')
      .leftJoinAndSelect('submission.paper', 'paper')
      .leftJoinAndSelect('paper.teacher', 'teacher')
      .leftJoinAndSelect('paper.committee', 'committee')
      .leftJoin('submission.writtenExamGrade', 'writtenExamGrade')
      .leftJoin('submission.result', 'result')
      .where('submission.sessionId = :sessionId', { sessionId: session.id });
    const exam = getExamExpressions(!!session.closedAt);
    Object.entries(exam).forEach(([name, expression]) => qb.addSelect(expression, `exam_${name}`));
    if(!filters) {
      return qb;
    }
    switch(filters.status) {
      case SubmissionStatus.NotSubmitted:
        qb.andWhere('submission.isSubmitted = 0 AND (submission.isValid IS NULL OR submission.isValid = 1)');
        break;
      case SubmissionStatus.Pending:
        qb.andWhere('submission.isSubmitted = 1 AND submission.isValid IS NULL');
        break;
      case SubmissionStatus.Valid:
        qb.andWhere('submission.isSubmitted = 1 AND submission.isValid = 1');
        break;
      case SubmissionStatus.Invalid:
        qb.andWhere('submission.isValid = 0');
        break;
      default:
        qb.andWhere('(submission.isSubmitted = 1 OR submission.isValid = 0)');
    }
    if(filters.examStatus) {
      qb.andWhere(`${exam.status} = :examStatus`, { examStatus: filters.examStatus });
    }
    if(filters.assigned !== undefined) {
      qb.andWhere(`paper.committeeId IS ${filters.assigned ? 'NOT ' : ''}NULL`);
    }
    if(filters.domainId) {
      qb.andWhere('domain.id = :domainId', { domainId: filters.domainId });
    }
    if(filters.studyProgramId) {
      qb.andWhere('studyProgram.id = :studyProgramId', { studyProgramId: filters.studyProgramId });
    }
    if(filters.search) {
      qb.andWhere(`(
        CONCAT(user.firstName, ' ', user.lastName) LIKE :search
        OR CONCAT(user.lastName, ' ', user.firstName) LIKE :search
        OR paper.title LIKE :search
      )`, { search: `%${filters.search}%` });
    }
    return qb;
  }

  private async getRows(qb: SelectQueryBuilder<Submission>): Promise<SubmissionOverview[]> {
    const { entities, raw } = await qb.getRawAndEntities();
    const documents = entities.length > 0
      ? await this.dataSource.getRepository(Document).find({
        select: { id: true, name: true, type: true, submissionId: true },
        where: { submissionId: In(entities.map(({ id }) => id)) },
      })
      : [];
    return entities.map((submission, i) => {
      submission.documents = documents.filter(({ submissionId }) => submissionId === submission.id);
      const hasMissingDocuments = submission.getMissingRequiredDocuments().some(({ uploadBy }) => uploadBy === 'student');
      const { documents: _, ...fields } = submission;
      return Object.assign(this.submissionsRepository.create(), fields, {
        status: getSubmissionStatus(submission),
        exam: parseExamProgress(raw[i]),
        hasMissingDocuments,
      });
    });
  }

}

function getSubmissionStatus({ isSubmitted, isValid }: Submission): SubmissionStatus {
  if(isValid === false) return SubmissionStatus.Invalid;
  if(!isSubmitted) return SubmissionStatus.NotSubmitted;
  return isValid ? SubmissionStatus.Valid : SubmissionStatus.Pending;
}

/**
 * SQL version of `getExamResult`, so that submissions can be filtered and sorted by grade. It also
 * tells absent students from those that are not graded yet.
 */
function getExamExpressions(isSessionClosed: boolean) {
  if(isSessionClosed) {
    // Students without a result did not take part
    const { Promoted, Failed, Pending } = ExamStatus;
    return {
      hasWrittenExam: 'COALESCE(result.hasWrittenExam, domain.hasWrittenExam)',
      writtenExamGrade: 'result.writtenExamGrade',
      isAbsentFromWrittenExam: '(result.hasWrittenExam = 1 AND result.writtenExamGrade IS NULL)',
      paperGrade: 'result.paperGrade',
      isAbsentFromPresentation: '(result.submissionId IS NOT NULL AND result.paperGrade IS NULL)',
      average: 'result.average',
      status: `(CASE WHEN result.submissionId IS NULL THEN '${Pending}' WHEN result.isPromoted = 1 THEN '${Promoted}' ELSE '${Failed}' END)`,
    };
  }
  const isWrittenExamEquivalated = `COALESCE(submission.equivalatedPart = 'written_exam', 0)`;
  const isPaperEquivalated = `COALESCE(submission.equivalatedPart = 'paper', 0)`;
  const writtenExamGrade = `(CASE
    WHEN domain.hasWrittenExam = 0 THEN NULL
    WHEN ${isWrittenExamEquivalated} THEN submission.equivalatedGrade
    ELSE NULLIF(GREATEST(COALESCE(writtenExamGrade.initialGrade, 0), COALESCE(writtenExamGrade.disputeGrade, 0)), 0)
  END)`;
  const paperGrade = `(CASE
    WHEN ${isPaperEquivalated} THEN submission.equivalatedGrade
    ELSE (
      SELECT TRUNCATE(AVG((pg.forPaper + pg.forPresentation) / 2), 2)
      FROM paper_grade pg
      WHERE pg.paperId = paper.id
    )
  END)`;
  const isAbsentFromWrittenExam = `(domain.hasWrittenExam = 1 AND ${writtenExamGrade} IS NULL AND writtenExamGrade.submissionId IS NOT NULL)`;
  const isAbsentFromPresentation = `(${paperGrade} IS NULL AND COALESCE(committee.finalGrades, 0) = 1)`;
  const average = `(CASE WHEN domain.hasWrittenExam = 1 THEN TRUNCATE((${writtenExamGrade} + ${paperGrade}) / 2, 2) ELSE ${paperGrade} END)`;
  const isPromoted = `(
    ${average} >= ${AVERAGE_PASS_GRADE} AND ${paperGrade} >= ${PART_PASS_GRADE}
    AND (domain.hasWrittenExam = 0 OR ${writtenExamGrade} >= ${PART_PASS_GRADE})
  )`;
  const isGraded = `(
    (domain.hasWrittenExam = 0 OR ${writtenExamGrade} IS NOT NULL OR ${isAbsentFromWrittenExam})
    AND (${paperGrade} IS NOT NULL OR ${isAbsentFromPresentation})
  )`;
  return {
    hasWrittenExam: 'domain.hasWrittenExam',
    writtenExamGrade,
    isAbsentFromWrittenExam,
    paperGrade,
    isAbsentFromPresentation,
    average,
    status: `(CASE WHEN ${isPromoted} THEN '${ExamStatus.Promoted}' WHEN ${isGraded} THEN '${ExamStatus.Failed}' ELSE '${ExamStatus.Pending}' END)`,
  };
}

function parseExamProgress(raw: Record<string, any>): ExamProgress {
  const parseGrade = (value: any) => value === null ? null : Number(value);
  const parseBoolean = (value: any) => Number(value) === 1;
  return {
    hasWrittenExam: parseBoolean(raw.exam_hasWrittenExam),
    writtenExamGrade: parseGrade(raw.exam_writtenExamGrade),
    isAbsentFromWrittenExam: parseBoolean(raw.exam_isAbsentFromWrittenExam),
    paperGrade: parseGrade(raw.exam_paperGrade),
    isAbsentFromPresentation: parseBoolean(raw.exam_isAbsentFromPresentation),
    average: parseGrade(raw.exam_average),
    status: raw.exam_status,
  };
}
