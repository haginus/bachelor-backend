import { Injectable } from '@nestjs/common';
import { SessionSettingsService } from '../common/services/session-settings.service';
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

  async find() {
    const usersRepo = this.dataSource.getRepository(User);
    const enrollmentsRepo = this.dataSource.getRepository(Enrollment);
    const signUpRequestsRepo = this.dataSource.getRepository(SignUpRequest);
    const papersRepo = this.dataSource.getRepository(Paper);
    const committeesRepo = this.dataSource.getRepository(Committee);
    const sessionId = await this.sessionSettingsService.getSessionId();

    const [
      studentCount,
      validatedStudentCount,
      teacherCount,
      validatedTeacherCount,
      signUpRequestCount,
      paperCount,
      assignedPaperCount,
      committeeCount,
    ] = await Promise.all([
      enrollmentsRepo.countBy({ graduatedAt: IsNull(), user: { disabledAt: IsNull() } }),
      enrollmentsRepo.countBy({ graduatedAt: IsNull(), user: { disabledAt: IsNull() }, validated: true }),
      usersRepo.countBy({ roles: HasRole(UserType.Teacher), disabledAt: IsNull() }),
      usersRepo.countBy({ roles: HasRole(UserType.Teacher), disabledAt: IsNull(), validated: true }),
      signUpRequestsRepo.count(),
      papersRepo.countBy({ submission: { sessionId, isSubmitted: true } }),
      papersRepo.countBy({ submission: { sessionId, isSubmitted: true }, committeeId: Not(IsNull()) }),
      committeesRepo.countBy({ sessionId }),
    ]);
    return [
      { title: 'Studenți', content: studentCount, extra: `din care ${validatedStudentCount} cu cont activ`, sectionPath: 'students' },
      { title: 'Profesori', content: teacherCount, extra: `din care ${validatedTeacherCount} cu cont activ`, sectionPath: 'teachers' },
      { title: 'Cereri de înregistrare', content: signUpRequestCount, sectionPath: 'sign-up-requests' },
      { title: 'Lucrări', content: paperCount, extra: `din care ${assignedPaperCount} atribuite`, sectionPath: 'papers' },
      { title: 'Comisii', content: committeeCount, sectionPath: 'committees' },
    ] satisfies Statistic[];
  }
}
