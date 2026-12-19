import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Put, Query, SerializeOptions, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { instanceToPlain } from "class-transformer";
import { ProfileDto } from "../dto/profile.dto";
import { ValidateUserDto } from "../dto/validate-user.dto";
import { UserQueryDto } from "../dto/user-query.dto";
import { UserLookupQueryDto } from "../dto/user-lookup.dto";
import { UserImportDto, UserImportSpecificationQueryDto } from "../dto/user-import.dto";
import { CreateUserDto } from "../dto/create-user.dto";
import { UpdateUserDto } from "../dto/update-user.dto";
import { EnrollmentDto } from "../dto/enrollment.dto";
import { GeneralAverageDto } from "../dto/general-average.dto";
import { ProfilesService } from "../services/profiles.service";
import { UsersService } from "../services/users.service";
import { EnrollmentsService } from "../services/enrollments.service";
import { UserImportsService } from "../services/user-imports.service";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { UserTypes } from "../../auth/decorators/user-types.decorator";
import { AllowWithoutArea } from "../../auth/decorators/allow-without-area.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { translate } from "../../i18n/translate";

/** Administrators manage every user, secretaries only manage students. */
@Controller('users')
export class UsersController {

  constructor(
    private readonly usersService: UsersService,
    private readonly enrollmentsService: EnrollmentsService,
    private readonly userImportsService: UserImportsService,
    private readonly profilesService: ProfilesService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  @AllowWithoutArea()
  @UseInterceptors(FileInterceptor('picture'))
  @Patch('me/profile')
  async patchProfile(
    @Body() dto: ProfileDto,
    @UploadedFile() picture: Express.Multer.File,
    @CurrentUser() user: RequestUser,
  ) {
    dto.picture = picture?.buffer;
    return this.profilesService.patch(user.id, dto);
  }

  @Post('me/validate')
  async validateUser(
    @CurrentUser() user: RequestUser,
    @Body() dto: ValidateUserDto,
  ) {
    return this.usersService.validate(user, dto);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get('check-email')
  async checkEmail(
    @Query('email') email: string,
  ) {
    const user = await this.usersService.findOneByEmailNullable(email);
    return { existingId: user?.id || null };
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get('lookup')
  async lookup(@Query() query: UserLookupQueryDto) {
    return this.usersService.lookup(query);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get('import/specification')
  async getImportSpecification(@Query() { role }: UserImportSpecificationQueryDto) {
    return this.userImportsService.getImportSpecification(role);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Post('import')
  @UseInterceptors(FileInterceptor('file'))
  async import(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UserImportDto,
    @CurrentUser() user: RequestUser,
  ) {
    this.checkRoleAccess(dto.role, user);
    return this.userImportsService.import(file?.buffer, dto, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary, UserType.Teacher])
  @SerializeOptions({ groups: ['full'] })
  @Get()
  async findAll(
    @Query() query: UserQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    this.checkRoleAccess(query.role, user);
    return this.getVisibleUsers(query, user);
  }

  /** Teachers can look for students while papers are allocated, but they cannot see their private details. */
  private async getVisibleUsers(query: UserQueryDto, user: RequestUser) {
    if(user.type !== UserType.Teacher) {
      return this.usersService.findAll(query);
    }
    if(!await this.sessionSettingsService.canApply()) {
      throw new ForbiddenException(translate('errors.users.searchOutsideAllocationPeriod'));
    }
    return instanceToPlain(await this.usersService.findAll({ ...query, detailed: false, onlyMissingPlagiarismReports: false }));
  }

  private checkRoleAccess(role: UserType | undefined, user: RequestUser) {
    if(user.type !== UserType.Admin && role !== UserType.Student) {
      throw new ForbiddenException();
    }
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @SerializeOptions({ groups: ['full'] })
  @Post()
  async create(
    @Body() dto: CreateUserDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.usersService.create(dto, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @SerializeOptions({ groups: ['full'] })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.findManagedUser(id, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @SerializeOptions({ groups: ['full'] })
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: RequestUser,
  ) {
    await this.findManagedUser(id, user);
    return this.usersService.update(id, dto, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @SerializeOptions({ groups: ['full'] })
  @Post(':id/enrollments')
  async createEnrollment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EnrollmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.enrollmentsService.create(id, dto, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @SerializeOptions({ groups: ['full'] })
  @Put(':id/enrollments/:enrollmentId')
  async updateEnrollment(
    @Param('id', ParseIntPipe) id: number,
    @Param('enrollmentId', ParseIntPipe) enrollmentId: number,
    @Body() dto: EnrollmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.enrollmentsService.update(id, enrollmentId, dto, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @SerializeOptions({ groups: ['full'] })
  @Put(':id/enrollments/:enrollmentId/general-average')
  async updateGeneralAverage(
    @Param('id', ParseIntPipe) id: number,
    @Param('enrollmentId', ParseIntPipe) enrollmentId: number,
    @Body() { generalAverage }: GeneralAverageDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.enrollmentsService.updateGeneralAverage(id, enrollmentId, generalAverage, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Post(':id/resend-activation-email')
  async resendActivationEmail(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.usersService.sendActivationEmail(await this.findManagedUser(id, user));
  }

  private async findManagedUser(id: number, requestUser: RequestUser) {
    const user = await this.usersService.findOneDetailed(id);
    this.usersService.checkCanManage(user, requestUser);
    return user;
  }

}
