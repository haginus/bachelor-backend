import { ClassSerializerInterceptor, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { UserTypesGuard } from './auth/guards/user-types.guard';
import { UserHydrationInterceptor } from './auth/interceptors/user-hydration.interceptor';
import { CommonModule } from './common/common.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { safePath } from './lib/utils';
import { SudoModule } from './auth/sudo.module';
import { SudoGuard } from './auth/guards/sudo.guard';
import { OffersModule } from './offers/offers.module';
import { ApplicationSubscriber } from './offers/subscribers/application.subscriber';
import { MailModule } from './mail/mail.module';
import { PapersModule } from './papers/papers.module';
import { GradingModule } from './grading/grading.module';
import { DocumentGenerationModule } from './document-generation/document-generation.module';
import { CsvModule } from './csv/csv.module';
import { StatisticsModule } from './statistics/statistics.module';
import { GoogleRecaptchaModule, GoogleRecaptchaNetwork } from '@nestlab/google-recaptcha';
import { ReportsModule } from './reports/reports.module';
import { SessionSelectionGuard } from './sessions/session-selection.guard';
import { SessionSelectionInterceptor } from './sessions/session-selection.interceptor';
import { SessionsModule } from './sessions/sessions.module';
import { FeedbackModule } from './feedback/feedback.module';
import { SentryModule } from '@sentry/nestjs/setup';
import { SentryUserInterceptor } from './auth/interceptors/sentry-user.interceptor';
import { databaseConfig } from './database.config';
import { IdentityModule } from './identity/identity.module';
import { AppI18nModule } from './i18n/app-i18n.module';

@Module({
  imports: [
    SentryModule.forRoot(),
    AppI18nModule,
    ServeStaticModule.forRoot({
      rootPath: safePath(process.cwd(), 'static'),
      serveRoot: '/static/',
    }),
    ConfigModule.forRoot({ 
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    GoogleRecaptchaModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        const secretKey = configService.get('RECAPTCHA_SECRET_KEY');
        return {
          secretKey,
          response: req => req.headers['recaptcha'],
          network: GoogleRecaptchaNetwork.Recaptcha,
          skipIf: () => process.env.NODE_ENV !== 'production' || !secretKey,
        }
      },
      inject: [ConfigService],
    }),
    TypeOrmModule.forRoot({
      ...databaseConfig,
      autoLoadEntities: true,
      subscribers: [ApplicationSubscriber],
      synchronize: false,
    }),
    CommonModule,
    MailModule,
    FeedbackModule,
    UsersModule,
    AuthModule,
    SudoModule,
    IdentityModule,
    OffersModule,
    PapersModule,
    GradingModule,
    DocumentGenerationModule,
    CsvModule,
    StatisticsModule,
    ReportsModule,
    SessionsModule,
  ],
  controllers: [],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: UserTypesGuard },
    { provide: APP_GUARD, useClass: SudoGuard },
    { provide: APP_GUARD, useClass: SessionSelectionGuard },
    { provide: APP_INTERCEPTOR, useClass: SessionSelectionInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor },
    { provide: APP_INTERCEPTOR, useClass: UserHydrationInterceptor },
    { provide: APP_INTERCEPTOR, useClass: SentryUserInterceptor },
  ],
})
export class AppModule {}
