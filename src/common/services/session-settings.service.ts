import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { SessionSettings } from "../entities/session-settings.entity";
import { DataSource, Repository } from "typeorm";
import { getDocumentStoragePath, stripTime } from "../../lib/utils";
import { SessionSettingsDto } from "../dto/session-settings.dto";
import { Log } from "../entities/log.entity";
import { DocumentReuploadRequest } from "../../papers/entities/document-reupload-request.entity";
import { Committee } from "../../grading/entities/committee.entity";
import { Application } from "../../offers/entities/application.entity";
import { Offer } from "../../offers/entities/offer.entity";
import { Document } from "../../papers/entities/document.entity";
import { Student } from "../../users/entities/user.entity";
import { PaperGrade } from "../../grading/entities/paper-grade.entity";
import { UserExtraData } from "../../users/entities/user-extra-data.entity";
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
      await queryRunner.manager.deleteAll(Log);
      const students = await queryRunner.manager.createQueryBuilder(Student, "student")
        .innerJoinAndSelect("student.paper", "paper")
        .leftJoinAndSelect("paper.grades", "grades")
        .getMany();
      for(const student of students) {
        if(student.paper.gradeAverage! >= 6) {
          await queryRunner.manager.remove(student);
          await queryRunner.manager.remove(student.paper);
        }
      }
      await queryRunner.manager.updateAll(Paper, { isValid: null, scheduledGrading: null });
      await queryRunner.manager.deleteAll(Submission);
      await queryRunner.manager.deleteAll(UserExtraData);
      await queryRunner.manager.deleteAll(Application);
      await queryRunner.manager.deleteAll(Offer);
      await queryRunner.manager.deleteAll(Document);
      await queryRunner.manager.deleteAll(DocumentReuploadRequest);
      await queryRunner.manager.deleteAll(PaperGrade);
      await queryRunner.manager.deleteAll(Committee);
      const sessionSettings = await queryRunner.manager.save(this.getDefaultSettings());
      await rm(getDocumentStoragePath(''), { recursive: true, force: true });
      await queryRunner.commitTransaction();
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