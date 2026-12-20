import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import { CommonModule } from '../common/common.module';
import { DocumentGenerationModule } from '../document-generation/document-generation.module';

@Module({
  imports: [CommonModule, DocumentGenerationModule],
  providers: [ReportsService],
  controllers: [ReportsController],
  exports: [ReportsService],
})
export class ReportsModule {}
