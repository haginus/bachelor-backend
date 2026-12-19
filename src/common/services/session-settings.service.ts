import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { SessionSettings } from "../entities/session-settings.entity";
import { DataSource, In, Repository } from "typeorm";
import { getDocumentStoragePath, stripTime } from "../../lib/utils";
import { SessionSettingsDto } from "../dto/session-settings.dto";
import { Log } from "../entities/log.entity";
import { DocumentReuploadRequest } from "../../papers/entities/document-reupload-request.entity";
import { Committee } from "../../grading/entities/committee.entity";
import { Application } from "../../offers/entities/application.entity";
import { Offer } from "../../offers/entities/offer.entity";
import { Document } from "../../papers/entities/document.entity";
import { Enrollment } from "../../users/entities/enrollment.entity";
import { PaperGrade } from "../../grading/entities/paper-grade.entity";
import { hasPassed } from "../../document-generation/utils";
import { Paper } from "../../papers/entities/paper.entity";
import { Submission } from "../../grading/entities/submission.entity";
import { rm } from "fs/promises";
import { translate } from '../../i18n/translate';

@Injectable()
export class SessionSettingsService {

  private settingsCache: SessionSettings | null = null;

  constructor(
    @InjectRepository(SessionSettings) private readonly sessionSettingsRepository: Repository<SessionSettings>,
    private readonly dataSource: DataSource,
  ) {}

  async getSettings(): Promise<SessionSettings> {
    if (this.settingsCache) {
      return this.settingsCache;
    }
    const settings = await this.getSettingsFromDb() ?? await this.createDefaultSettings();
    this.settingsCache = settings;
    return settings;
  }

  async canApply(): Promise<boolean> {
    const settings = await this.getSettings();
    return settings.canApply();
  }

  async canUploadSecretaryFiles(): Promise<boolean> {
    const settings = await this.getSettings();
    return settings.canUploadSecretaryFiles();
  }

  async canUploadPaperFiles(): Promise<boolean> {
    const settings = await this.getSettings();
    return settings.canUploadPaperFiles();
  }

  async updateSettings(partialDto: SessionSettingsDto) {
    const currentSettings = await this.getSettings();
    const updatedSettings = this.sessionSettingsRepository.create(currentSettings);
    this.sessionSettingsRepository.merge(updatedSettings, partialDto);
    if(updatedSettings.applyEndDate < updatedSettings.applyStartDate) {
      throw new BadRequestException(translate('errors.sessionSettings.applicationEndBeforeStart'));
    }
    if(updatedSettings.fileSubmissionStartDate < updatedSettings.applyStartDate) {
      throw new BadRequestException(translate('errors.sessionSettings.documentStartBeforeApplicationStart'));
    }
    if(updatedSettings.fileSubmissionEndDate < updatedSettings.fileSubmissionStartDate) {
      throw new BadRequestException(translate('errors.sessionSettings.documentEndBeforeStart'));
    }
    if(updatedSettings.paperSubmissionEndDate < updatedSettings.fileSubmissionStartDate) {
      throw new BadRequestException(translate('errors.sessionSettings.thesisDeadlineBeforeDocumentStart'));
    }
    if(updatedSettings.paperSubmissionEndDate > updatedSettings.fileSubmissionEndDate) {
      throw new BadRequestException(translate('errors.sessionSettings.thesisDeadlineAfterDocumentEnd'));
    }
    if(updatedSettings.writtenExamDate) {
      if(updatedSettings.writtenExamDate < updatedSettings.fileSubmissionStartDate) {
        throw new BadRequestException(translate('errors.sessionSettings.writtenExamBeforeDocumentStart'));
      }
    } else {
      if(updatedSettings.writtenExamGradesPublic || updatedSettings.writtenExamDisputedGradesPublic) {
        throw new BadRequestException(translate('errors.sessionSettings.examDateRequiredForPublishing'));
      }
      if(updatedSettings.writtenExamDisputeEndDate) {
        throw new BadRequestException(translate('errors.sessionSettings.examDateRequiredForAppeals'));
      }
    }
    if(updatedSettings.writtenExamDisputeEndDate && updatedSettings.writtenExamDate) {
      if(updatedSettings.writtenExamDisputeEndDate < updatedSettings.writtenExamDate) {
        throw new BadRequestException(translate('errors.sessionSettings.appealDeadlineBeforeExam'));
      }
    }
    const savedSettings = await this.sessionSettingsRepository.save(updatedSettings);
    this.settingsCache = savedSettings;
    return savedSettings;
  }

  async beginNewSession() {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const manager = queryRunner.manager;
      const papers = await manager.find(Paper, {
        relations: {
          grades: true,
          enrollment: {
            studyProgram: { domain: true },
            submission: { writtenExamGrade: true },
          },
        },
      });
      const passedPapers = papers.filter(paper => paper.enrollment && hasPassed(paper));
      const passedPaperIds = new Set(passedPapers.map(paper => paper.id));

      await manager.deleteAll(Log);
      if(passedPapers.length > 0) {
        // Graduates keep their account, but they can no longer act for this enrollment.
        await manager.update(Enrollment, { id: In(passedPapers.map(paper => paper.enrollmentId)) }, { graduatedAt: new Date() });
        await manager.delete(Paper, { id: In([...passedPaperIds]) });
      }
      await manager.updateAll(Paper, { isValid: null, scheduledGrading: null });
      await manager.deleteAll(Submission);
      await manager.deleteAll(Application);
      await manager.deleteAll(Offer);
      await manager.deleteAll(Document);
      await manager.deleteAll(DocumentReuploadRequest);
      await manager.deleteAll(PaperGrade);
      await manager.deleteAll(Committee);
      // Students that keep their paper register it again in the new session.
      const keptPapers = papers.filter(paper => paper.enrollment && !passedPaperIds.has(paper.id));
      if(keptPapers.length > 0) {
        await manager.insert(Submission, keptPapers.map(paper => ({ enrollmentId: paper.enrollmentId, isSubmitted: false })));
      }
      const sessionSettings = await manager.save(this.getDefaultSettings());
      await queryRunner.commitTransaction();
      this.settingsCache = sessionSettings;
      await rm(getDocumentStoragePath(''), { recursive: true, force: true });
      return sessionSettings;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  private async getSettingsFromDb(): Promise<SessionSettings | null> {
    return this.sessionSettingsRepository.findOneBy({ id: 1 });
  }

  private getDefaultSettings(): SessionSettings {
    const currentDate = stripTime(new Date());
    return this.sessionSettingsRepository.create({
      id: 1,
      sessionName: "Sesiune nouă",
      currentPromotion: currentDate.getFullYear().toString(),
      applyStartDate: currentDate,
      applyEndDate: currentDate,
      fileSubmissionStartDate: currentDate,
      fileSubmissionEndDate: currentDate,
      paperSubmissionEndDate: currentDate,
      allowPaperGrading: false,
      writtenExamDate: null,
      writtenExamDisputeEndDate: null,
      writtenExamGradesPublic: false,
      writtenExamDisputedGradesPublic: false,
    });
  }

  private async createDefaultSettings(): Promise<SessionSettings> {
    const defaultSettings = this.getDefaultSettings();
    return this.sessionSettingsRepository.save(defaultSettings);
  } 
}