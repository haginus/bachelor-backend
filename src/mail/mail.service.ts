import { MailerService } from '@nestjs-modules/mailer';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { join } from 'path';
import { ReactEmailAdapter } from './adapters/react-email.adapter';
import { mailContexts } from './mock';
import { User } from '../users/entities/user.entity';
import { RequestUser } from '../lib/interfaces/jwt-payload.interface';
import { Application } from '../offers/entities/application.entity';
import { SignUpRequest } from '../users/entities/sign-up-request.entity';
import { Paper } from '../papers/entities/paper.entity';
import { EquivalationRequest } from '../grading/entities/equivalation-request.entity';
import { EquivalationStatus } from '../lib/enums/equivalation-status.enum';
import { DocumentReuploadRequest } from '../papers/entities/document-reupload-request.entity';
import { FeedbackDto } from '../feedback/feedback.dto';
import { filterFalsy } from '../lib/utils';
import { translate } from '../i18n/translate';

@Injectable()
export class MailService {
  constructor(private mailerService: MailerService, private configService: ConfigService) {
    this.frontendUrl = this.configService.get<string>('FRONTEND_URL')!;
    this.secretaryEmail = this.configService.get<string>('SECRETARY_EMAIL')!;
    this.sysadminEmail = this.configService.get<string>('SYSADMIN_EMAIL')!;
  }

  private readonly frontendUrl: string;
  private readonly secretaryEmail: string;
  private readonly sysadminEmail: string;

  async sendWelcomeEmail(user: User, token: string) {
    return this.mailerService.sendMail({
      to: user.email,
      subject: 'Activați contul dvs.',
      template: './welcome',
      context: { user, token },
    });
  }

  async sendResetPasswordEmail(user: User, token: string) {
    const url = `${this.frontendUrl}/login/token/${token}`;
    return this.mailerService.sendMail({
      to: user.email,
      subject: 'Resetați parola contului dvs.',
      template: './reset-password',
      context: { user, url },
    });
  }
  
  async sendFeedbackEmail(report: FeedbackDto) {
    return this.mailerService.sendMail({
      to: this.sysadminEmail,
      cc: report.replyToEmail,
      replyTo: report.replyToEmail,
      subject: `[${report.type.toUpperCase()}] Tichet nou de la ${report.user.firstName} ${report.user.lastName}`,
      template: './feedback',
      context: { report },
    });
  }

  async sendSignUpRequestNoticeEmail(signUpRequest: SignUpRequest) {
    const url = `${this.frontendUrl}/admin/sign-up-requests?id=${signUpRequest.id}`;
    return this.mailerService.sendMail({
      to: this.secretaryEmail,
      subject: `[Finalizare studii] Cerere nouă de înregistrare de la ${signUpRequest.firstName} ${signUpRequest.lastName}`,
      template: './sign-up-request-notice',
      context: { signUpRequest, url },
    });
  }

  async sendNewApplicationEmail(studentUser: User, teacherUser: User, application: Application) {
    const url = `${this.frontendUrl}/teacher/applications/pending/${application.offerId}`;
    return this.mailerService.sendMail({
      to: teacherUser.email,
      replyTo: studentUser.email,
      subject: `Cerere de asociere nouă de la ${studentUser.firstName} ${studentUser.lastName}`,
      template: './application-received',
      context: { studentUser, teacherUser, application, url },
    });
  }

  async sendRejectedApplicationEmail(studentUser: User, teacherUser: User, application: Application) {
    const url = `${this.frontendUrl}/student/teachers`;
    return this.mailerService.sendMail({
      to: studentUser.email,
      subject: 'Cerere de asociere respinsă',
      template: './application-rejected',
      context: { studentUser, teacherUser, application, url },
    });
  }

  async sendAcceptedApplicationEmail(studentUser: User, teacherUser: User, application: Application) {
    const url = `${this.frontendUrl}/student/submission`;
    return this.mailerService.sendMail({
      to: studentUser.email,
      subject: 'Cerere de asociere acceptată',
      template: './application-accepted',
      context: { studentUser, teacherUser, application, url },
    });
  }

  async sendPaperCreatedEmail(paper: Paper) {
    const url = `${this.frontendUrl}/student/submission`;
    return this.mailerService.sendMail({
      to: paper.enrollment.user.email,
      subject: `Asocierea dvs. cu ${paper.teacher.firstName} ${paper.teacher.lastName}`,
      template: './paper-created',
      context: { paper, url },
    });
  }

  async sendPaperRemovedEmail(student: User, teacher: User) {
    const url = `${this.frontendUrl}/student/teachers`;
    return this.mailerService.sendMail({
      to: student.email,
      subject: 'Asociere ruptă - Găsiți alt profesor',
      template: './paper-removed',
      context: { student, teacher, url },
    });
  }

  async sendDocumentReuploadRequestNoticeEmail(paper: Paper, requests: DocumentReuploadRequest[], requestUser?: RequestUser) {
    const user = paper.enrollment.user;
    const url = `${this.frontendUrl}/student/submission`;
    return this.mailerService.sendMail({
      to: user.email,
      replyTo: filterFalsy([requestUser?.email, this.sysadminEmail]),
      subject: 'Solicitare de reîncărcare a documentelor',
      template: './document-reupload-request-notice',
      context: { user, requests, url, requiredDocuments: paper.submission.requiredDocuments },
    });
  }

  async sendEquivalationReviewedEmail(student: User, request: EquivalationRequest) {
    const url = `${this.frontendUrl}/student/results`;
    return this.mailerService.sendMail({
      to: student.email,
      subject: request.status === EquivalationStatus.Approved
        ? 'Probă echivalată'
        : request.status === EquivalationStatus.Rejected ? 'Cerere de echivalare respinsă' : 'Echivalare anulată',
      template: './equivalation-reviewed',
      context: { student, request, url },
    });
  }

  async getMockMail(templateName: string) {
    const mailContext = mailContexts[templateName];
    if(!mailContext) {
      throw new BadRequestException(translate('errors.mail.previewContextNotFound', { templateName }));
    }
    const adapter = new ReactEmailAdapter();
    const templatePath = join(__dirname, 'templates', templateName + '.js');
    return adapter.renderTemplate(templatePath, mailContext);
  }
}
