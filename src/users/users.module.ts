import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Domain } from './entities/domain.entity';
import { StudyProgram } from './entities/study-program.entity';
import { User } from './entities/user.entity';
import { Enrollment } from './entities/enrollment.entity';
import { Profile } from './entities/profile.entity';
import { UsersService } from './services/users.service';
import { DomainsController } from './controllers/domains.controller';
import { DomainsService } from './services/domains.service';
import { ProfilesService } from './services/profiles.service';
import { UsersController } from './controllers/users.controller';
import { CommonModule } from '../common/common.module';
import { StudyProgramsService } from './services/study-programs.service';
import { EnrollmentsService } from './services/enrollments.service';
import { UserImportsService } from './services/user-imports.service';
import { SudoModule } from '../auth/sudo.module';
import { PapersModule } from '../papers/papers.module';
import { CsvModule } from '../csv/csv.module';
import { MailModule } from '../mail/mail.module';
import { ActivationToken } from './entities/activation-token.entity';
import { SignUpRequest } from './entities/sign-up-request.entity';
import { SignUpRequestsController } from './controllers/sign-up-requests.controller';
import { SignUpRequestsService } from './services/sign-up-requests.service';
import { DocumentGenerationModule } from '../document-generation/document-generation.module';

@Module({
  imports: [
    CommonModule,
    MailModule,
    CsvModule,
    DocumentGenerationModule,
    PapersModule,
    SudoModule,
    TypeOrmModule.forFeature([
      Domain,
      StudyProgram,
      Enrollment,
      SignUpRequest,
      ActivationToken,
      Profile,
      User,
    ]),
  ],
  controllers: [
    DomainsController,
    SignUpRequestsController,
    UsersController,
  ],
  providers: [
    DomainsService,
    StudyProgramsService,
    EnrollmentsService,
    ProfilesService,
    UsersService,
    UserImportsService,
    SignUpRequestsService,
  ],
  exports: [
    DomainsService,
    StudyProgramsService,
    EnrollmentsService,
    UsersService,
  ],
})
export class UsersModule {}
