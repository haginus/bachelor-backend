import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { UserTypes } from "../../auth/decorators/user-types.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { ApplicationsService } from "../services/applications.service";
import { ApplicationQueryDto } from "../dto/application-query.dto";
import { ApplicationDto } from "../dto/application.dto";

@Controller('applications')
export class ApplicationsController {

  constructor(private readonly applicationsService: ApplicationsService) {}

  @UserTypes([UserType.Teacher, UserType.Student])
  @Get('me')
  findTeacherOffers(
    @CurrentUser() user: RequestUser,
    @Query() query: ApplicationQueryDto,
  ) {
    return user.type === UserType.Student
      ? this.applicationsService.findAllByEnrollment(user.enrollmentId!, query)
      : this.applicationsService.findAllByTeacher(user.id, query);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.applicationsService.findOne(id, user);
  }

  @Post()
  @UserTypes([UserType.Student])
  createApplication(
    @Body() dto: ApplicationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.applicationsService.create(dto, user);
  }

  @UserTypes([UserType.Teacher])
  @Post(':id/accept')
  acceptApplication(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.applicationsService.accept(id, user);
  }

  @UserTypes([UserType.Teacher])
  @Post(':id/decline')
  declineApplication(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.applicationsService.decline(id, user);
  }

  @UserTypes([UserType.Student])
  @Delete(':id')
  withdrawApplication(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.applicationsService.withdraw(id, user);
  }

}