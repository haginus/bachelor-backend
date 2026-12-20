import { Injectable } from '@nestjs/common';
import { SessionSettingsService } from '../common/services/session-settings.service';
import { SubmissionResult } from '../grading/entities/submission-result.entity';
import { EquivalationRequest } from '../grading/entities/equivalation-request.entity';
import { EquivalationStatus } from '../lib/enums/equivalation-status.enum';
import { Committee } from '../grading/entities/committee.entity';
import { Statistic } from '../lib/interfaces/statistic.interface';
import { Paper } from '../papers/entities/paper.entity';
import { SignUpRequest } from '../users/entities/sign-up-request.entity';
import { User } from '../users/entities/user.entity';
import { Enrollment } from '../users/entities/enrollment.entity';
import { HasRole } from '../users/has-role';
import { UserType } from '../lib/enums/user-type.enum';
import { DataSource, IsNull, Not } from 'typeorm';

@Injectable()
export class StatisticsService {

  constructor(
    private readonly dataSource: DataSource,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  async find(): Promise<Statistic[]> {
    const session = await this.sessionSettingsService.getSettings();
    return session.closedAt ? this.findForClosedSession(session.id) : this.findForActiveSession(session.id);
  }

  private async findForClosedSession(sessionId: number): Promise<Statistic[]> {
    const resultsRepo = this.dataSource.getRepository(SubmissionResult);
    const [participantCount, promotedCount, paperCount, assignedPaperCount, committeeCount] = await Promise.all([
      resultsRepo.countBy({ submission: { sessionId } }),
      resultsRepo.countBy({ submission: { sessionId }, isPromoted: true }),
      ...this.countPapers(sessionId),
      this.dataSource.getRepository(Committee).countBy({ sessionId }),
    ]);
    return [
      { title: 'Participanți', content: participantCount, extra: `din care ${promotedCount} promovați` },
      { title: 'Dosare', content: paperCount, extra: `din care ${assignedPaperCount} atribuite`, sectionPath: 'submissions' },
      { title: 'Comisii', content: committeeCount, sectionPath: 'committees' },
    ];
  }

  /** Counts the papers of the registered students, then those that were assigned to a committee. */
  private countPapers(sessionId: number) {
    const papersRepo = this.dataSource.getRepository(Paper);
    const submission = { sessionId, isSubmitted: true };
    return [
      papersRepo.countBy({ submission }),
      papersRepo.countBy({ submission, committeeId: Not(IsNull()) }),
    ] as const;
  }

  private async findForActiveSession(sessionId: number): Promise<Statistic[]> {
    const usersRepo = this.dataSource.getRepository(User);
    const enrollmentsRepo = this.dataSource.getRepository(Enrollment);
    const signUpRequestsRepo = this.dataSource.getRepository(SignUpRequest);
    const committeesRepo = this.dataSource.getRepository(Committee);

    const [
      studentCount,
      validatedStudentCount,
      teacherCount,
      validatedTeacherCount,
      signUpRequestCount,
      paperCount,
      assignedPaperCount,
      committeeCount,
      pendingEquivalationCount,
    ] = await Promise.all([
      enrollmentsRepo.countBy({ graduatedAt: IsNull(), user: { disabledAt: IsNull() } }),
      enrollmentsRepo.countBy({ graduatedAt: IsNull(), user: { disabledAt: IsNull() }, validated: true }),
      usersRepo.countBy({ roles: HasRole(UserType.Teacher), disabledAt: IsNull() }),
      usersRepo.countBy({ roles: HasRole(UserType.Teacher), disabledAt: IsNull(), validated: true }),
      signUpRequestsRepo.count(),
      ...this.countPapers(sessionId),
      committeesRepo.countBy({ sessionId }),
      this.dataSource.getRepository(EquivalationRequest).countBy({ submission: { sessionId }, status: EquivalationStatus.Pending }),
    ]);
    return [
      { title: 'Studenți', content: studentCount, extra: `din care ${validatedStudentCount} cu cont activ`, sectionPath: 'students' },
      { title: 'Profesori', content: teacherCount, extra: `din care ${validatedTeacherCount} cu cont activ`, sectionPath: 'teachers' },
      { title: 'Cereri de înregistrare', content: signUpRequestCount, sectionPath: 'sign-up-requests' },
      { title: 'Dosare', content: paperCount, extra: `din care ${assignedPaperCount} atribuite`, sectionPath: 'submissions' },
      { title: 'Comisii', content: committeeCount, sectionPath: 'committees' },
      { title: 'Cereri de echivalare', content: pendingEquivalationCount, extra: 'în așteptare', sectionPath: 'equivalations' },
    ];
  }
}
