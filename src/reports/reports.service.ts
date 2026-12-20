import { BadRequestException, Injectable, Logger, StreamableFile } from '@nestjs/common';
import { createReadStream, statSync } from 'fs';
import { BehaviorSubject } from 'rxjs';
import { DocumentGenerationService } from '../document-generation/services/document-generation.service';
import { FileGenerationStatus } from '../lib/interfaces/file-generation-status.interface';
import { getContentDispositionHeader, getSessionReportStoragePath } from '../lib/utils';
import { ExamSession } from '../common/entities/exam-session.entity';
import { SessionSettingsService } from '../common/services/session-settings.service';
import { captureException } from '@sentry/nestjs';
import { translate } from '../i18n/translate';

@Injectable()
export class ReportsService {

  constructor(
    private readonly documentGenerationService: DocumentGenerationService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  private readonly logger = new Logger(ReportsService.name);

  /** Status of the final report of the active session */
  private finalReportGenerationStatus = this.createStatus();

  private createStatus() {
    return new BehaviorSubject<FileGenerationStatus>({ progress: 0, status: 'not_started' });
  }

  getFinalReportGenerationStatus() {
    return this.finalReportGenerationStatus.asObservable();
  }

  generateFinalReport() {
    if (this.finalReportGenerationStatus.value.status === 'in_progress') {
      throw new BadRequestException(translate('errors.reports.alreadyGenerating'));
    }

    // The session may be closed until the report is ready
    const generationStatus = this.finalReportGenerationStatus;
    this.documentGenerationService.generateFinalReportArchive().subscribe({
      next: (status) => {
        generationStatus.next(status);
      },
      error: (error) => {
        captureException(error);
        generationStatus.next({
          progress: generationStatus.value.progress,
          status: 'failed',
        });
      },
    });
  }

  /**
   * Keeps the official documents of a session as they were when it was closed, because students and
   * study programs may change later. It continues in the background, so closing does not wait for it.
   */
  handleSessionClosed(session: ExamSession) {
    this.finalReportGenerationStatus.complete();
    this.finalReportGenerationStatus = this.createStatus();
    this.sessionSettingsService.runInSession(session, () => {
      const destination = getSessionReportStoragePath(session.id);
      this.documentGenerationService.generateFinalReportArchive({ destination, includeDocuments: false }).subscribe({
        complete: () => this.logger.log(`Saved the report of session ${session.id}.`),
        error: (error) => {
          captureException(error);
          this.logger.error(`Could not save the report of session ${session.id}.`, error?.stack);
        },
      });
    });
  }

  getFinalReport() {
    const status = this.finalReportGenerationStatus.value;
    if (status.status !== 'completed' || !status.filePath) {
      throw new BadRequestException(translate('errors.reports.notGenerated'));
    }
    const statResult = statSync(status.filePath);
    return new StreamableFile(createReadStream(status.filePath), { 
      length: statResult.size,
      disposition: getContentDispositionHeader('Raport final.zip'),
    });
  }

  async generateReportFile(fileName: string): Promise<StreamableFile> {
    switch(fileName) {
      case 'written_exam_catalog_pdf':
        return new StreamableFile(await this.documentGenerationService.generateWrittenExamCatalogPdf(), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader('Catalog proba scrisă.pdf'),
        });
      case 'written_exam_catalog_docx':
        return new StreamableFile(await this.documentGenerationService.generateWrittenExamCatalogDocx(), {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          disposition: getContentDispositionHeader('Catalog proba scrisă.docx'),
        });
      case 'written_exam_after_disputes_catalog_pdf':
        return new StreamableFile(await this.documentGenerationService.generateWrittenExamCatalogPdf(true), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader('Catalog proba scrisă după contestații.pdf'),
        });
      case 'written_exam_after_disputes_catalog_docx':
        return new StreamableFile(await this.documentGenerationService.generateWrittenExamCatalogDocx(true), {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          disposition: getContentDispositionHeader('Catalog proba scrisă după contestații.docx'),
        });
      case 'final_catalog_pdf':
        return new StreamableFile(await this.documentGenerationService.generateFinalCatalogPdf(), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader('Catalog final.pdf'),
        });
      case 'final_catalog_docx':
        return new StreamableFile(await this.documentGenerationService.generateFinalCatalogDocx(), {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          disposition: getContentDispositionHeader('Catalog final.docx'),
        });
      case 'final_catalog_xlsx':
        return new StreamableFile(await this.documentGenerationService.generateFinalCatalogXlsx(), {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          disposition: getContentDispositionHeader('Catalog final.xlsx'),
        });
      case 'centralizing_catalog_pdf':
        return new StreamableFile(await this.documentGenerationService.generateCentralizingCatalogPdf(), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader('Catalog centralizator.pdf'),
        });
      case 'centralizing_catalog_docx':
        return new StreamableFile(await this.documentGenerationService.generateCentralizingCatalogDocx(), {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          disposition: getContentDispositionHeader('Catalog centralizator.docx'),
        });
      case 'centralizing_catalog_xlsx':
        return new StreamableFile(await this.documentGenerationService.generateCentralizingCatalogXlsx(), {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          disposition: getContentDispositionHeader('Catalog centralizator.xlsx'),
        });
      case 'committee_compositions_pdf':
        return new StreamableFile(await this.documentGenerationService.generateCommitteeCompositionsPdf(), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader('Componența comisiilor și planificarea pe săli și zile.pdf'),
        });
      case 'student_assignation_pdf':
        return new StreamableFile(await this.documentGenerationService.generateCommitteeStudentAssignationPdf(), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader('Repartizarea studenților pe comisii.pdf'),
        });
      case 'student_assignation_xlsx':
        return new StreamableFile(await this.documentGenerationService.generateCommitteeStudentAssignationXlsx(), {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          disposition: getContentDispositionHeader('Repartizarea studenților pe comisii.xlsx'),
        });
      case 'paper_list_xlsx':
        return new StreamableFile(await this.documentGenerationService.generatePapersXlsx({ fullStudent: true }), {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          disposition: getContentDispositionHeader('Lista lucrărilor.xlsx'),
        });
      case 'submitted_paper_list_xlsx':
        return new StreamableFile(await this.documentGenerationService.generatePapersXlsx({ onlySubmitted: true, fullStudent: true }), {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          disposition: getContentDispositionHeader('Lista lucrărilor înscrise.xlsx'),
        });
      default:
        throw new BadRequestException(translate('errors.files.invalidName'));
    }
  }

}
