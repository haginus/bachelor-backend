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
import { PapersService } from "../../papers/services/papers.service";
import { Offer } from "../entities/offer.entity";
import { translate } from '../../i18n/translate';

@Injectable()
export class ApplicationsService {
  
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Application) private readonly applicationsRepository: Repository<Application>,
    private readonly sessionSettingsService: SessionSettingsService,
    private readonly offersService: OffersService,
    private readonly enrollmentsService: EnrollmentsService,
    private readonly papersService: PapersService,
    private readonly mailService: MailService,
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

  private async getWhereClause(query: ApplicationQueryDto, offer: FindOptionsWhere<Offer> = {}) {
    const where: FindOptionsWhere<Application> = {
      offer: { ...offer, sessionId: await this.sessionSettingsService.getSessionId() },
    };
    if(query.state) {
      where.accepted = query.state === 'pending' ? IsNull() : query.state === 'accepted' ? true : false;
    }
    if(query.offerId) {
      where.offerId = query.offerId;
    }
    return where;
  }

  async findAllByEnrollment(enrollmentId: number, query: ApplicationQueryDto): Promise<Application[]> {
    return this.applicationsRepository.find({
      where: { 
        ...await this.getWhereClause(query),
        enrollmentId,
      },
      relations: this.mergeRelations({ 
        offer: { teacher: true } 
      }),
    });
  }

  async findAllByTeacher(teacherId: number, query: ApplicationQueryDto): Promise<Application[]> {
    return this.applicationsRepository.find({
      where: await this.getWhereClause(query, { teacher: { id: teacherId } }),
      relations: this.mergeRelations({
        enrollment: { user: true },
      }),
    });
  }

  async findOne(id: number, user?: RequestUser): Promise<Application> {
    const application = await this.applicationsRepository.findOne({
      where: { id, offer: { sessionId: await this.sessionSettingsService.getSessionId() } },
      relations: this.mergeRelations({
        enrollment: { user: true, studyProgram: { domain: true } },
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
    if(enrollment.graduatedAt) {
      throw new BadRequestException(translate('errors.applications.graduated'));
    }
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
    application.accepted = true;
    const { title, description, enrollment, offer: { teacher, topics } } = application;
    await this.dataSource.transaction(async manager => {
      await manager.save(application);
      await this.papersService.saveNew({ title, description, topics, enrollment, teacher }, {
        creationMode: 'applicationAccepted',
        applicationId: id,
        payload: {
          title,
          description,
          enrollmentId: enrollment.id,
          teacherId: teacher.id,
          topicIds: topics.map(topic => topic.id),
        },
      }, manager, user);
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