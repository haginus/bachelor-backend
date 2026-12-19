import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FindManyOptions, In, Repository } from "typeorm";
import { Domain } from "../entities/domain.entity";
import { DomainDto } from "../dto/domain.dto";
import { StudyProgram } from "../entities/study-program.entity";
import { StudyProgramDto } from "../dto/study-program.dto";
import { Enrollment } from "../entities/enrollment.entity";
import { UsersService } from "./users.service";
import { indexArray } from "../../lib/utils";
import { UserType } from "../../lib/enums/user-type.enum";
import { translate } from '../../i18n/translate';

@Injectable()
export class DomainsService {

  constructor(
    @InjectRepository(Domain) private domainsRepository: Repository<Domain>,
    @InjectRepository(StudyProgram) private studyProgramsRepository: Repository<StudyProgram>,
    @InjectRepository(Enrollment) private enrollmentsRepository: Repository<Enrollment>,
    private readonly usersService: UsersService,
  ) {}

  private getFindOptions(detailed: boolean): FindManyOptions<Domain> {
    return {
      relations: {
        studyPrograms: {
          secretary: detailed,
        },
      },
      select: {
        id: true,
        identityId: detailed,
        name: true,
        type: true,
        paperType: true,
        hasWrittenExam: true,
        studentCount: detailed,
        offerCount: detailed,
        studyPrograms: {
          id: true,
          identityId: detailed,
          catalogName: detailed,
          name: true,
          studyYears: true,
          studyForm: true,
          studentCount: detailed,
          secretary: detailed,
        }
      }
    }
  }

  async findAll(detailed = false): Promise<Domain[]> {
    return this.domainsRepository.find(this.getFindOptions(detailed));
  }

  async findAllByIds(ids: number[]): Promise<Domain[]> {
    const domains = await this.domainsRepository.findBy({ id: In(ids) });
    if(domains.length !== ids.length) {
      throw new NotFoundException(translate('errors.domains.someNotFound'));
    }
    return domains;
  }

  async findOne(id: number): Promise<Domain> {
    const domain = await this.domainsRepository.findOne({ 
      where: { id }, 
      ...this.getFindOptions(true)
    });
    if(!domain) {
      throw new NotFoundException();
    }
    return domain;
  }

  private async mapStudyPrograms(studyPrograms: StudyProgramDto[]): Promise<StudyProgram[]> {
    return Promise.all(
      studyPrograms.map(async (dto) => {
        const studyProgram = this.studyProgramsRepository.create(dto);
        if(dto.secretaryId) {
          studyProgram.secretary = await this.usersService.findOneWithRole(dto.secretaryId, UserType.Secretary);
        } else {
          studyProgram.secretary = null;
        }
        return studyProgram;
      })
    );
  }

  async create(dto: DomainDto): Promise<Domain> {
    const domain = this.domainsRepository.create(dto);
    domain.studyPrograms = await this.mapStudyPrograms(dto.studyPrograms);
    await this.domainsRepository.save(domain);
    return this.findOne(domain.id);
  }

  async update(id: number, dto: DomainDto): Promise<Domain> {
    const domain = await this.findOne(id);
    this.checkIdentityFields(domain, dto);
    const updatedDomain = this.domainsRepository.merge(domain, dto);
    updatedDomain.studyPrograms = await this.mapStudyPrograms(dto.studyPrograms);
    await this.domainsRepository.save(updatedDomain);
    return this.findOne(id);
  }

  /** What comes from FMI Identity would be overwritten by the next synchronization. */
  private checkIdentityFields(domain: Domain, dto: DomainDto) {
    const studyProgramsById = indexArray(dto.studyPrograms.filter(({ id }) => id), ({ id }) => id!);
    const hasChanges = domain.name !== dto.name || domain.type !== dto.type || domain.studyPrograms.some(studyProgram => {
      const { name, studyForm, studyYears } = studyProgramsById[studyProgram.id] || {};
      return studyProgram.identityId && (
        studyProgram.name !== name || studyProgram.studyForm !== studyForm || studyProgram.studyYears !== studyYears
      );
    });
    if(domain.identityId && hasChanges) {
      throw new BadRequestException(translate('errors.domains.managedByIdentity'));
    }
  }

  async delete(id: number): Promise<void> {
    const domain = await this.findOne(id);
    if(domain.identityId) {
      throw new BadRequestException(translate('errors.domains.managedByIdentity'));
    }
    // Enrollments of graduates and removed enrollments are kept, so they also prevent the deletion.
    const hasEnrollments = await this.enrollmentsRepository.exists({
      where: { studyProgram: { domain: { id } } },
      withDeleted: true,
    });
    if(hasEnrollments) {
      throw new BadRequestException(translate('errors.domains.hasStudents'));
    }
    await this.domainsRepository.remove(domain);
  }

}