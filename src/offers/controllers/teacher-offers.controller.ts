import { Controller, Get, Query } from "@nestjs/common";
import { TeacherOffersService } from "../services/teacher-offers.service";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { UserTypes } from "../../auth/decorators/user-types.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { TeacherOffersQueryDto } from "../dto/teacher-offers-query.dto";

@Controller('teacher-offers')
export class TeacherOffersController {

  constructor(private readonly teacherOffersService: TeacherOffersService) {}

  @UserTypes(UserType.Student)
  @Get()
  async getTeacherOffers(
    @CurrentUser() user: RequestUser,
    @Query() query: TeacherOffersQueryDto
  ) {
    return this.teacherOffersService.findTeacherOffers(user.enrollmentId!, query);
  }

}