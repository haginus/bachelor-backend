import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Application } from "../entities/application.entity";
import { FindOptionsRelations, FindOptionsWhere, IsNull, Repository, DataSource } from "typeorm";
import { ApplicationQueryDto } from "../dto/application-query.dto";
import { merge } from "lodash";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { EnrollmentsService } from "../../users/services/enrollments.service";
import { UserType } from "../../lib/enums/user-type.enum";
import { ApplicationDto } from "../dto/application.dto";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { OffersService } from "./offers.service";
import { MailService } from "../../mail/mail.service";
import { Paper } from "../../papers/entities/paper.entity";
import { RequiredDocumentsService } from "../../papers/services/required-documents.service";
import { LoggerService } from "../../common/services/logger.service";
import { LogName } from "../../lib/enums/log-name.enum";
import { Submission } from "../../grading/entities/submission.entity";
import { translate } from '../../i18n/translate';

@Injectable()
export class ApplicationsService {
  
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Application) private readonly applicationsRepository: Repository<Application>,
    private readonly sessionSettingsService: SessionSettingsService,
    private readonly offersService: OffersService,
    private readonly enrollmentsService: EnrollmentsService,
    private readonly requiredDocumentsService: RequiredDocumentsService,
    private readonly mailService: MailService,
    private readonly loggerService: LoggerService,
  ) {}

  defaultRelations: FindOptionsRelations<Application> = {
    offer: {
      topics: true,
      domain: true,
    }
  };

  private mergeRelations(relations: FindOptionsRelations<Application>): FindOptionsRelations<Application> {
    return merge({}, this.defaultRelations, relations);
  }

  getWhereClause(query: ApplicationQueryDto) {
    const where: FindOptionsWhere<Application> = {};
    if(query.state) {
      where.accepted = query.state === 'pending' ? IsNull() : query.state === 'accepted' ? true : false;
    }
    if(query.offerId) {
      where.offerId = query.offerId;
    }
    return where;
  }

  findAllByEnrollment(enrollmentId: number, query: ApplicationQueryDto): Promise<Application[]> {
    return this.applicationsRepository.find({
      where: { 
        ...this.getWhereClause(query),
        enrollmentId,
      },
      relations: this.mergeRelations({ 
        offer: { teacher: true } 
      }),
    });
  }

  findAllByTeacher(teacherId: number, query: ApplicationQueryDto): Promise<Application[]> {
    return this.applicationsRepository.find({
      where: { 
        ...this.getWhereClause(query),
        offer: { teacher: { id: teacherId } }
      },
      relations: this.mergeRelations({
        enrollment: { user: true },
      }),
    });
  }

  async findOne(id: number, user?: RequestUser): Promise<Application> {
    const application = await this.applicationsRepository.findOne({
      where: { id },
      relations: this.mergeRelations({
        enrollment: { user: true },
        offer: { teacher: true },
      }),
    });
    if(!application) {
      throw new NotFoundException();
    }
    if(
      user && (
        (user.type === UserType.Student && application.enrollmentId !== user.enrollmentId) ||
        (user.type === UserType.Teacher && application.offer.teacher.id !== user.id) ||
        user.type === UserType.Secretary
      )
    ) {
      throw new ForbiddenException();
    }
    return application;
  }

  async create(dto: ApplicationDto, user: RequestUser): Promise<Application> {
    if(!await this.sessionSettingsService.canApply()) {
      throw new BadRequestException(translate('errors.applications.outsideApplicationPeriod'));
    }
    const enrollment = await this.enrollmentsService.findOne(user.enrollmentId!);
    if(enrollment.paper) {
      throw new BadRequestException(translate('errors.applications.thesisAlreadyAssigned'));
    }
    const offer = await this.offersService.findOne(dto.offerId);
    if(offer.domain.id !== enrollment.studyProgram.domain.id) {
      throw new BadRequestException(translate('errors.applications.offerNotEligible'));
    }
    if(offer.availableSeats <= 0) {
      throw new BadRequestException(translate('errors.applications.offerFull'));
    }
    const existingApplication = await this.applicationsRepository.findOne({
      where: {
        offer: { id: dto.offerId },
        enrollmentId: enrollment.id,
      },
    });
    if(existingApplication) {
      throw new BadRequestException(translate('errors.applications.alreadyApplied'));
    }
    const application = this.applicationsRepository.create({
      ...dto,
      offer,
      enrollment,
    });
    const savedApplication = await this.applicationsRepository.save(application);
    await this.mailService.sendNewApplicationEmail(enrollment.user, savedApplication.offer.teacher, savedApplication);
    return savedApplication;
  }

  private async findApplicationForTeacher(id: number, user: RequestUser): Promise<Application> {
    const application = await this.findOne(id);
    if(application.accepted !== null) {
      throw new BadRequestException(translate('errors.applications.alreadyAnswered'));
    }
    if(application.offer.teacher.id !== user.id) {
      throw new ForbiddenException();
    }
    return application;
  }

  async accept(id: number, user: RequestUser): Promise<Application> {
    const application = await this.findApplicationForTeacher(id, user);
    if(application.offer.availableSeats <= 0) {
      throw new BadRequestException(translate('errors.applications.increaseOfferLimit'));
    }
    const paperType = application.offer.domain.paperType;
    if(!paperType) {
      throw new BadRequestException(translate('errors.papers.paperTypeNotSet'));
    }
    application.accepted = true;
    const paperPayload = {
      title: application.title,
      description: application.description,
      type: paperType,
      enrollmentId: application.enrollmentId,
      teacherId: application.offer.teacher.id,
      topicIds: application.offer.topics.map(t => t.id),
    };
    const paper = this.dataSource.getRepository(Paper).create({
      ...paperPayload,
      topics: application.offer.topics,
      enrollment: application.enrollment,
      teacher: application.offer.teacher,
      requiredDocuments: [],
    });
    paper.requiredDocuments = await this.requiredDocumentsService.getRequiredDocumentsForPaper(paper);
    const submission = this.dataSource.getRepository(Submission).create({
      isSubmitted: false,
      enrollment: application.enrollment,
    });
    await this.dataSource.transaction(async manager => {
      await manager.save(application);
      // Remove other pending applications of the student
      await manager.delete(Application, {
        enrollmentId: application.enrollmentId,
        accepted: IsNull(),
      });
      await manager.save(paper);
      await manager.save(submission);
      await this.loggerService.log({
        name: LogName.PaperCreated,
        paperId: paper.id,
        meta: {
          creationMode: 'applicationAccepted',
          applicationId: id,
          payload: paperPayload,
        }
      }, { user, manager });
      await this.loggerService.log({
        name: LogName.SubmissionCreated,
        userId: application.enrollment.userId,
        submissionId: submission.id,
      }, { user, manager });
      await this.mailService.sendAcceptedApplicationEmail(application.enrollment.user, application.offer.teacher, application);
    });
    return application;
  }

  async decline(id: number, user: RequestUser): Promise<Application> {
    const application = await this.findApplicationForTeacher(id, user);
    application.accepted = false;
    const savedApplication = await this.applicationsRepository.save(application);
    await this.mailService.sendRejectedApplicationEmail(savedApplication.enrollment.user, savedApplication.offer.teacher, savedApplication);
    return savedApplication;
  }

  async withdraw(id: number, user: RequestUser): Promise<void> {
    const application = await this.findOne(id);
    if(application.accepted !== null) {
      throw new BadRequestException(translate('errors.applications.alreadyAnswered'));
    }
    if(application.enrollmentId !== user.enrollmentId) {
      throw new ForbiddenException();
    }
    await this.applicationsRepository.delete(id);
  }

}