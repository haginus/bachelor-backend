import { Controller, Get, HttpCode, MessageEvent, Param, Post, Sse, StreamableFile } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { UserTypes } from '../auth/decorators/user-types.decorator';
import { UserType } from '../lib/enums/user-type.enum';
import { map, Observable } from 'rxjs';
import { AllowInClosedSession } from '../sessions/decorators/allow-in-closed-session.decorator';

@Controller('reports')
@UserTypes([UserType.Admin, UserType.Secretary])
export class ReportsController {

  constructor(
    private readonly reportsService: ReportsService,
  ) {}

  @Get('files/:fileName')
  async generateCommitteeFile(
    @Param('fileName') fileName: string,
  ) {
    return this.reportsService.generateReportFile(fileName);
  }

  @Sse('final-report')
  getFinalReportStatus(): Observable<MessageEvent> {
    return this.reportsService.getFinalReportGenerationStatus().pipe(
      map(data => ({ data })),
    );
  }

  @AllowInClosedSession()
  @HttpCode(204)
  @Post('final-report/generate')
  async generateFinalReport() {
    await this.reportsService.generateFinalReport();
  }

  @Get('final-report/download')
  getFinalReport() {
    return this.reportsService.getFinalReport();
  }

  @Get('archived-report/download')
  getArchivedReport() {
    return this.reportsService.getArchivedReport();
  }
}
