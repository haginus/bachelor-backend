import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { ReportsModule } from '../reports/reports.module';
import { SessionClosingController } from './session-closing.controller';
import { SessionsController } from './sessions.controller';
import { SessionClosingService } from './session-closing.service';

@Module({
  imports: [
    CommonModule,
    ReportsModule,
  ],
  controllers: [SessionClosingController, SessionsController],
  providers: [SessionClosingService],
})
export class SessionsModule {}
