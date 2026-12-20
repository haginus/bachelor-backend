import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { UserTypes } from "../../auth/decorators/user-types.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { AddEquivalationDto, CreateEquivalationRequestDto, EquivalationRequestQueryDto, RejectEquivalationRequestDto } from "../dto/equivalation-request.dto";
import { EquivalationRequestsService } from "../services/equivalation-requests.service";

/** Students ask to use the grade of a part that they passed in a previous session. Staff review the requests. */
@Controller('equivalation-requests')
@UserTypes([UserType.Admin, UserType.Secretary])
export class EquivalationRequestsController {

  constructor(private readonly equivalationRequestsService: EquivalationRequestsService) {}

  @Get()
  findAll(@Query() query: EquivalationRequestQueryDto) {
    return this.equivalationRequestsService.findAll(query);
  }

  @UserTypes(UserType.Student)
  @Get('me')
  findMine(@CurrentUser() user: RequestUser) {
    return this.equivalationRequestsService.findAllByEnrollment(user.enrollmentId!);
  }

  @UserTypes(UserType.Student)
  @Post()
  create(
    @Body() dto: CreateEquivalationRequestDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.equivalationRequestsService.create(dto, user);
  }

  @UserTypes(UserType.Student)
  @Delete(':id')
  @HttpCode(204)
  async cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    await this.equivalationRequestsService.cancel(id, user);
  }

  @Post('add')
  add(
    @Body() dto: AddEquivalationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.equivalationRequestsService.add(dto, user);
  }

  @Post(':id/approve')
  approve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.equivalationRequestsService.approve(id, user);
  }

  @Post(':id/reject')
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectEquivalationRequestDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.equivalationRequestsService.reject(id, dto, user);
  }

  @Post(':id/undo-approval')
  undoApproval(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.equivalationRequestsService.undoApproval(id, user);
  }

}
