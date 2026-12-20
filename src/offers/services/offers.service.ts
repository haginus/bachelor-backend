import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Offer } from "../entities/offer.entity";
import { Repository } from "typeorm";
import { UsersService } from "../../users/services/users.service";
import { UserType } from "../../lib/enums/user-type.enum";
import { OfferDto } from "../dto/offer.dto";
import { DomainsService } from "../../users/services/domains.service";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { TopicsService } from "../../common/services/topics.service";
import { translate } from '../../i18n/translate';

@Injectable()
export class OffersService {
  
  constructor(
    @InjectRepository(Offer) private readonly offersRepository: Repository<Offer>,
    private readonly domainsService: DomainsService,
    private readonly usersService: UsersService,
    private readonly topicsService: TopicsService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  private async getQueryBuilder({ withTeacher = true, detailed = false }: { withTeacher?: boolean; detailed?: boolean } = {}) {
    let qb = this.offersRepository.createQueryBuilder('offer')
      .leftJoinAndSelect('offer.domain', 'domain')
      .leftJoinAndSelect('offer.topics', 'topic')
      .where('offer.sessionId = :sessionId', { sessionId: await this.sessionSettingsService.getSessionId() });
    if(withTeacher) {
      qb = qb.leftJoinAndSelect('offer.teacher', 'teacher').leftJoinAndSelect('teacher.profile', 'profile');
    }
    if(detailed) {
      qb.addSelect(['offer.pendingApplicationCount', 'offer.takenSeats']);
    }
    return qb;
  }

  async findAllByTeacher(teacherId: number): Promise<Offer[]> {
    return (await this.getQueryBuilder({ withTeacher: false, detailed: true }))
      .andWhere('offer.teacherId = :teacherId', { teacherId })
      .getMany();
  }

  async findOne(id: number, detailed = false): Promise<Offer> {
    const offer = await (await this.getQueryBuilder({ detailed }))
      .andWhere('offer.id = :id', { id })
      .getOne();
    if(!offer) {
      throw new NotFoundException();
    }
    return offer;
  }

  private async getDtoRelations(dto: OfferDto) {
    return {
      domain: await this.domainsService.findOne(dto.domainId),
      teacher: await this.usersService.findOneWithRole(dto.teacherId, UserType.Teacher),
      topics: await this.topicsService.findByIds(dto.topicIds),
    };
  }

  async create(dto: OfferDto): Promise<Offer> {
    const relations = await this.getDtoRelations(dto);
    const offer = this.offersRepository.create({
      ...dto,
      ...relations,
      sessionId: await this.sessionSettingsService.getSessionId(),
    });
    await this.offersRepository.save(offer);
    return this.findOne(offer.id);
  }

  async update(id: number, dto: OfferDto): Promise<Offer> {
    const offer = await this.findOne(id);
    if(offer.teacher.id !== dto.teacherId) {
      throw new ForbiddenException();
    }
    const relations = await this.getDtoRelations(dto);
    const updatedOffer = this.offersRepository.merge(offer, {
      ...dto,
      ...relations,
    });
    await this.offersRepository.save(updatedOffer);
    return this.findOne(id);
  }

  async delete(id: number, teacherId?: number): Promise<void> {
    const offer = await this.findOne(id, true);
    if(teacherId && offer.teacher.id !== teacherId) {
      throw new ForbiddenException();
    }
    if(offer.takenSeats > 0) {
      throw new BadRequestException(translate('errors.offers.acceptedStudentsPreventDeletion'));
    }
    await this.offersRepository.remove(offer);
  }
}