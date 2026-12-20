import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Committee } from './entities/committee.entity';
import { CommitteeMember } from './entities/committee-member.entity';
import { CommitteeActivityDay } from './entities/committee-activity-day.entity';
import { PaperGrade } from './entities/paper-grade.entity';
import { CommitteesController } from './controllers/committees.controller';
import { CommitteesService } from './services/committees.service';
import { UsersModule } from '../users/users.module';
import { DocumentGenerationModule } from '../document-generation/document-generation.module';
import { CommonModule } from '../common/common.module';
import { PaperAutoAssignService } from './services/paper-auto-assign.service';
import { Submission } from './entities/submission.entity';
import { SubmissionResult } from './entities/submission-result.entity';
import { WrittenExamGrade } from './entities/written-exam-grade.entity';
import { WrittenExamGradesService } from './services/written-exam-grades.service';
import { SubmissionsService } from './services/submissions.service';
import { SubmissionOverviewsService } from './services/submission-overviews.service';
import { SubmissionsController } from './controllers/submissions.controller';
import { WrittenExamController } from './controllers/written-exam.controller';
import { CsvModule } from '../csv/csv.module';
import { EquivalationRequest } from './entities/equivalation-request.entity';
import { EquivalationRequestsController } from './controllers/equivalation-requests.controller';
import { EquivalationRequestsService } from './services/equivalation-requests.service';
import { MailModule } from '../mail/mail.module';
import { PapersModule } from '../papers/papers.module';

@Module({
  imports: [
    CommonModule,
    MailModule,
    UsersModule,
    PapersModule,
    DocumentGenerationModule,
    CsvModule,
    TypeOrmModule.forFeature([
      Submission,
      SubmissionResult,
      EquivalationRequest,
      WrittenExamGrade,
      Committee,
      CommitteeMember,
      CommitteeActivityDay,
      PaperGrade,
    ]),
  ],
  controllers: [
    SubmissionsController,
    WrittenExamController,
    CommitteesController,
    EquivalationRequestsController,
  ],
  providers: [
    SubmissionsService,
    SubmissionOverviewsService,
    WrittenExamGradesService,
    CommitteesService,
    PaperAutoAssignService,
    EquivalationRequestsService,
  ],
})
export class GradingModule {}
