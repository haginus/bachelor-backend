import { Injectable } from "@nestjs/common";
import { User } from "../../users/entities/user.entity";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { EnrollmentsService } from "../../users/services/enrollments.service";
import { DataSource } from "typeorm";
import { TeacherOffersQueryDto } from "../dto/teacher-offers-query.dto";
import { plainToInstance } from "class-transformer";
import { TeacherOfferDto } from "../dto/teacher-offer.dto";
import { Application } from "../entities/application.entity";

@Injectable()
export class TeacherOffersService {

  constructor(
    private readonly dataSource: DataSource,
    private readonly enrollmentsService: EnrollmentsService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  async findTeacherOffers(enrollmentId: number, query: TeacherOffersQueryDto): Promise<TeacherOfferDto[]> {
    const enrollment = await this.enrollmentsService.findOne(enrollmentId);
    let qb = this.dataSource.createQueryBuilder(User, 'teacher')
      .leftJoinAndSelect('teacher.offers', 'offer')
      .leftJoinAndSelect('offer.topics', 'topics')
      .leftJoinAndSelect('teacher.profile', 'profile')
      .where('offer.domainId = :domainId', { domainId: enrollment.studyProgram.domain.id })
      .andWhere('offer.sessionId = :sessionId', { sessionId: await this.sessionSettingsService.getSessionId() })
      .andWhere('teacher.disabledAt IS NULL');
    
    if(query?.isSuggested) {
      const topicIds = await this.dataSource.createQueryBuilder()
        .select('et.topicId', 'topicId')
        .from('enrollment_topics', 'et')
        .where('et.enrollmentId = :enrollmentId', { enrollmentId })
        .getRawMany<{ topicId: number }>();
      
      query.topicIds = topicIds.map(t => t.topicId);
    }
    if(query.onlyActive) {
      qb = qb.andWhere('offer.takenSeats < offer.limit');
    }
    if(query.topicIds?.length) {
      qb = qb
        .leftJoin('offer.topics', 'topic')
        .andWhere('topic.id IN (:...topicIds)', { topicIds: query.topicIds });
    }
    if(query.search) {
      qb.andWhere(
        `(
          CONCAT(teacher.firstName, ' ', teacher.lastName) LIKE :search
          OR
          CONCAT(teacher.lastName, ' ', teacher.firstName) LIKE :search
        )`,
        { search: `%${query.search}%` },
      );
    }
    const teacherOffers = plainToInstance(TeacherOfferDto, await qb.getMany(), { excludeExtraneousValues: true });
    const studentApplications = await this.dataSource.createQueryBuilder(Application, 'application')
      .select('application.offerId', 'offerId')
      .where('application.enrollmentId = :enrollmentId', { enrollmentId })
      .getRawMany<{ offerId: number }>();
    const appliedOfferIds = new Set(studentApplications.map(a => a.offerId));
    teacherOffers.flatMap(t => t.offers).forEach(offer => {
      offer.hasApplied = appliedOfferIds.has(offer.id);
    });
    return teacherOffers;

  }
}