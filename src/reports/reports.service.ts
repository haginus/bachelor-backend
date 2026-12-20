import { BadRequestException, Injectable, Logger, NotFoundException, StreamableFile } from '@nestjs/common';
import { createReadStream, existsSync, statSync } from 'fs';
import { rename } from 'fs/promises';
import { BehaviorSubject, from, lastValueFrom, Observable, switchMap } from 'rxjs';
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

  /** Status of the final report that was requested for each session */
  private readonly finalReportStatuses = new Map<number, BehaviorSubject<FileGenerationStatus>>();

  private async getFinalReportStatus() {
    const sessionId = await this.sessionSettingsService.getSessionId();
    let status = this.finalReportStatuses.get(sessionId);
    if(!status) {
      status = new BehaviorSubject<FileGenerationStatus>({ progress: 0, status: 'not_started' });
      this.finalReportStatuses.set(sessionId, status);
    }
    return status;
  }

  getFinalReportGenerationStatus(): Observable<FileGenerationStatus> {
    return from(this.getFinalReportStatus()).pipe(switchMap(status => status));
  }

  async generateFinalReport() {
    const generationStatus = await this.getFinalReportStatus();
    if (generationStatus.value.status === 'in_progress') {
      throw new BadRequestException(translate('errors.reports.alreadyGenerating'));
    }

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

  async getFinalReport() {
    const { value: status } = await this.getFinalReportStatus();
    if (status.status !== 'completed' || !status.filePath) {
      throw new BadRequestException(translate('errors.reports.notGenerated'));
    }
    return this.getReportFile(status.filePath, 'Raport final.zip');
  }

  private getReportFile(filePath: string, name: string) {
    return new StreamableFile(createReadStream(filePath), {
      length: statSync(filePath).size,
      disposition: getContentDispositionHeader(name),
    });
  }

  /**
   * Keeps the official documents of a closed session as they were, because students and study
   * programs may change later.
   */
  async archiveSession(session: ExamSession): Promise<void> {
    const destination = getSessionReportStoragePath(session.id);
    // An unfinished archive must not be mistaken for a complete one
    const temporaryPath = `${destination}.part`;
    try {
      await this.sessionSettingsService.runInSession(session, () => lastValueFrom(
        this.documentGenerationService.generateFinalReportArchive({ destination: temporaryPath, includeDocuments: false })
      ));
      await rename(temporaryPath, destination);
      this.logger.log(`Saved the report of session ${session.id}.`);
    } catch(error) {
      captureException(error);
      this.logger.error(`Could not save the report of session ${session.id}.`, error);
    }
  }

  /** Saves the reports that could not be saved when their session was closed. */
  async archiveMissingSessions(): Promise<void> {
    for(const session of await this.sessionSettingsService.findAll()) {
      if(session.closedAt && !existsSync(getSessionReportStoragePath(session.id))) {
        await this.archiveSession(session);
      }
    }
  }

  /** The report saved when the session was closed */
  async getArchivedReport(): Promise<StreamableFile> {
    const session = await this.sessionSettingsService.getSettings();
    const filePath = getSessionReportStoragePath(session.id);
    if(!session.closedAt || !existsSync(filePath)) {
      throw new NotFoundException(translate('errors.reports.archiveNotFound'));
    }
    return this.getReportFile(filePath, `Raport sesiune ${session.sessionName}.zip`);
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
