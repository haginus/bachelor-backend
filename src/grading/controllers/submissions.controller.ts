import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, SerializeOptions, StreamableFile, UseInterceptors } from "@nestjs/common";
import { SubmissionsService } from "../services/submissions.service";
import { SubmissionOverviewsService } from "../services/submission-overviews.service";
import { SubmissionDocumentsArchiveQueryDto, SubmissionOverviewQueryDto, ValidateSubmissionDto } from "../dto/submission-overview.dto";
import { SubmissionQueryDto } from "../dto/submission-query.dto";
import { UserTypes } from "../../auth/decorators/user-types.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { WrittenExamGradesSerializer } from "../../auth/interceptors/written-exam-grades-serializer.interceptor";
import { getContentDispositionHeader } from "../../lib/utils";

@Controller('submissions')
export class SubmissionsController {

  constructor(
    private readonly submissionsService: SubmissionsService,
    private readonly submissionOverviewsService: SubmissionOverviewsService,
  ) {}

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get()
  @UseInterceptors(WrittenExamGradesSerializer)
  findAll(@Query() query: SubmissionQueryDto) {
    return this.submissionsService.findAll(query);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get('overviews')
  findAllOverviews(@Query() query: SubmissionOverviewQueryDto) {
    return this.submissionOverviewsService.findAll(query);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @SerializeOptions({ groups: ['full', 'writtenExamGradesPublic', 'writtenExamDisputedGradesPublic'] })
  @Get('overviews/:id')
  findOverview(@Param('id', ParseIntPipe) id: number) {
    return this.submissionOverviewsService.findOne(id);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get('export/zip')
  async exportDocumentsArchive(@Query() query: SubmissionDocumentsArchiveQueryDto) {
    const buffer = await this.submissionOverviewsService.exportDocumentsArchive(query);
    return new StreamableFile(buffer, { type: 'application/zip', disposition: getContentDispositionHeader('Arhivă documente.zip') });
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Post(':id/validate')
  validate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ValidateSubmissionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.submissionsService.validate(id, dto, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Post(':id/undo-validation')
  undoValidation(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.submissionsService.undoValidation(id, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get('stats')
  getStats() {
    return this.submissionsService.getStats();
  }

  @UserTypes(UserType.Student)
  @UseInterceptors(WrittenExamGradesSerializer)
  @Get('me')
  findMine(@CurrentUser() user: RequestUser) {
    return this.submissionsService.findOneByEnrollment(user.enrollmentId!);
  }

  @UserTypes(UserType.Student)
  @Get('me/results')
  findMyResults(@CurrentUser() user: RequestUser) {
    return this.submissionsService.findResults(user.enrollmentId!);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get(':id')
  @UseInterceptors(WrittenExamGradesSerializer)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.submissionsService.findOne(id);
  }

  @UserTypes([UserType.Admin, UserType.Secretary, UserType.Student])
  @UseInterceptors(WrittenExamGradesSerializer)
  @Post(':id/submit')
  async submit(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.submissionsService.submit(id, user);
  }

  @Post(':id/unsubmit')
  @UseInterceptors(WrittenExamGradesSerializer)
  async unsubmit(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.submissionsService.unsubmit(id, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get('export/csv')
  async exportCsv() {
    const buffer = await this.submissionsService.exportCsv();
    return new StreamableFile(buffer, { type: 'text/csv', disposition: getContentDispositionHeader('Note proba scrisă.csv') });
  }

}