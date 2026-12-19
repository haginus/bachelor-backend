import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { SignUpRequest } from "../entities/sign-up-request.entity";
import { FindOptionsRelations, Repository } from "typeorm";
import { isUndefined, omitBy } from "lodash";
import { StudyProgramsService } from "./study-programs.service";
import { SignUpRequestDto } from "../dto/sign-up-request.dto";
import { User } from "../entities/user.entity";
import { MailService } from "../../mail/mail.service";
import { SignUpRequestPartialDto } from "../dto/sign-up-request-partial.dto";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { CreateUserDto } from "../dto/create-user.dto";
import { UsersService } from "./users.service";
import { translate } from '../../i18n/translate';

@Injectable()
export class SignUpRequestsService {
  
  constructor(
    @InjectRepository(SignUpRequest) private readonly signUpRequestsRepository: Repository<SignUpRequest>,
    private readonly usersService: UsersService,
    private readonly studyProgramsService: StudyProgramsService,
    private readonly mailService: MailService,
  ) {}

  private readonly defaultRelations: FindOptionsRelations<SignUpRequest> = {
    specialization: { domain: true },
  };

  async findAll(): Promise<SignUpRequest[]> {
    return this.signUpRequestsRepository.find({
      relations: this.defaultRelations,
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: number): Promise<SignUpRequest> {
    const signUpRequest = await this.signUpRequestsRepository.findOne({ 
      where: { id },
      relations: this.defaultRelations,
    });
    if(!signUpRequest) {
      throw new NotFoundException();
    }
    return signUpRequest;
  }

  private async checkEmail(email: string): Promise<void> {
    const entity = (
      (await this.usersService.findOneByEmailNullable(email)) || 
      (await this.signUpRequestsRepository.findOneBy({ email }))
    );
    if(entity) {
      throw new ConflictException(translate('errors.signUpRequests.emailAlreadyRegistered'));
    }
  }

  async create(dto: SignUpRequestDto): Promise<SignUpRequest> {
    await this.checkEmail(dto.email);
    const specialization = await this.studyProgramsService.findOne(dto.specializationId);
    const signUpRequest = this.signUpRequestsRepository.create({
      ...dto,
      specialization,
    });
    const savedRequest = await this.signUpRequestsRepository.save(signUpRequest);
    this.mailService.sendSignUpRequestNoticeEmail(savedRequest);
    return savedRequest;
  }

  async accept(id: number, additionalChanges?: SignUpRequestPartialDto, requestUser?: RequestUser): Promise<User> {
    const signUpRequest = await this.findOne(id);
    const specializationId = additionalChanges?.specializationId || signUpRequest.specialization?.id;
    if(!specializationId) {
      throw new BadRequestException(translate('errors.signUpRequests.specializationRequired'));
    }
    const request = { ...signUpRequest, ...omitBy(additionalChanges, isUndefined) };
    const userDto: CreateUserDto = {
      firstName: request.firstName,
      lastName: request.lastName,
      cnp: request.CNP,
      email: request.email,
      enrollment: {
        studyProgramId: specializationId,
        groupName: request.group,
        promotionYear: Number(request.promotion),
        enrollmentNumber: request.identificationCode,
        enrollmentYear: Number(request.matriculationYear),
        fundingForm: request.fundingForm,
        generalAverage: additionalChanges?.generalAverage ?? null,
      },
    };
    const user = await this.usersService.create(userDto, requestUser);
    await this.signUpRequestsRepository.remove(signUpRequest);
    return user;
  }

  async reject(id: number): Promise<void> {
    const signUpRequest = await this.findOne(id);
    await this.signUpRequestsRepository.remove(signUpRequest);
  }

}