import { ConflictException, Injectable } from "@nestjs/common";
import { DataSource, EntityManager, In, IsNull } from "typeorm";
import { ExamSession } from "../common/entities/exam-session.entity";
import { SessionSettingsService } from "../common/services/session-settings.service";
import { SubmissionResult } from "../grading/entities/submission-result.entity";
import { Submission } from "../grading/entities/submission.entity";
import { getExamResult } from "../grading/exam-result";
import { translate } from "../i18n/translate";
import { Paper } from "../papers/entities/paper.entity";
import { RequiredDocumentsService } from "../papers/services/required-documents.service";
import { ReportsService } from "../reports/reports.service";
import { Enrollment } from "../users/entities/enrollment.entity";

@Injectable()
export class SessionClosingService {

  constructor(
    private readonly dataSource: DataSource,
    private readonly sessionSettingsService: SessionSettingsService,
    private readonly reportsService: ReportsService,
    private readonly requiredDocumentsService: RequiredDocumentsService,
  ) {}

  /**
   * Closes the active session and starts another one. The data of the closed session is kept as it
   * is. Students that did not pass take a copy of their paper to the new session.
   */
  async beginNewSession(): Promise<ExamSession> {
    const { id } = await this.sessionSettingsService.getSettings();
    const { closedSession, newSession } = await this.dataSource.transaction(async manager => {
      // The lock makes sure that the session is closed only once
      const session = await manager.findOne(ExamSession, { where: { id, closedAt: IsNull() }, lock: { mode: 'pessimistic_write' } });
      if(!session) {
        throw new ConflictException(translate('errors.sessionSettings.alreadyClosed'));
      }
      const papers = (await manager.find(Paper, {
        where: { submission: { sessionId: id } },
        relations: {
          grades: true,
          topics: true,
          enrollment: { user: true, studyProgram: { domain: true } },
          submission: { writtenExamGrade: true },
        },
      })).filter(({ enrollment }) => enrollment); // It may have been removed
      const promotedEnrollmentIds = await this.saveResults(papers, manager);
      if(promotedEnrollmentIds.size > 0) {
        // Graduates keep their account, but they can no longer act for this enrollment.
        await manager.update(Enrollment, { id: In([...promotedEnrollmentIds]) }, { graduatedAt: new Date() });
      }
      session.closedAt = new Date();
      const closedSession = await manager.save(session);
      const newSession = await this.sessionSettingsService.startSession(manager);
      await this.copyPapers(papers.filter(({ enrollmentId }) => !promotedEnrollmentIds.has(enrollmentId)), newSession, manager);
      return { closedSession, newSession };
    });
    this.sessionSettingsService.setActiveSession(newSession);
    // It can take a while, so it continues in the background
    void this.reportsService.archiveSession(closedSession);
    return newSession;
  }

  /** Saves how the students did. Returns the IDs of the enrollments that passed the final examination. */
  private async saveResults(papers: Paper[], manager: EntityManager): Promise<Set<number>> {
    const promotedEnrollmentIds = new Set<number>();
    const results: SubmissionResult[] = [];
    for(const paper of papers) {
      const { submission } = paper;
      const hasTakenPart = submission.isSubmitted || !!submission.writtenExamGrade || paper.grades.length > 0;
      if(!hasTakenPart) continue;
      const result = getExamResult(paper);
      results.push(manager.create(SubmissionResult, { ...result, submissionId: submission.id }));
      if(result.isPromoted) {
        promotedEnrollmentIds.add(paper.enrollmentId);
      }
    }
    await manager.save(results, { chunk: 100 });
    return promotedEnrollmentIds;
  }

  /** Students that keep their paper have to register it again. */
  private async copyPapers(papers: Paper[], session: ExamSession, manager: EntityManager) {
    const newSubmissions: Submission[] = [];
    for(const paper of papers) {
      newSubmissions.push(manager.create(Submission, {
        enrollmentId: paper.enrollmentId,
        sessionId: session.id,
        isSubmitted: false,
        isValid: null,
        requiredDocuments: await this.requiredDocumentsService.getRequiredDocumentsForPaper(paper),
      }));
    }
    const submissions = await manager.save(newSubmissions, { chunk: 100 });
    await manager.save(papers.map(({ title, description, type, teacherId, enrollmentId, topics, createdAt }, i) => manager.create(Paper, {
      title,
      description,
      type,
      teacherId,
      enrollmentId,
      topics,
      // Students can only change their paper some time after they receive it
      createdAt,
      submissionId: submissions[i].id,
    })), { chunk: 100 });
  }

}
