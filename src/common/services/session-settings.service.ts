import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { AsyncLocalStorage } from "async_hooks";
import { EntityManager, IsNull, Repository } from "typeorm";
import { ExamSession } from "../entities/exam-session.entity";
import { stripTime } from "../../lib/utils";
import { SessionSettingsDto } from "../dto/session-settings.dto";
import { translate } from '../../i18n/translate';

@Injectable()
export class SessionSettingsService {

  private activeSessionCache: ExamSession | null = null;
  private readonly sessionContext = new AsyncLocalStorage<ExamSession>();

  constructor(
    @InjectRepository(ExamSession) private readonly sessionSettingsRepository: Repository<ExamSession>,
  ) {}

  /** Returns the current session: the active one, unless the code runs inside {@link runInSession}. */
  async getSettings(): Promise<ExamSession> {
    const session = this.sessionContext.getStore() ?? this.activeSessionCache;
    if (session) {
      return session;
    }
    this.activeSessionCache = await this.findActiveSession() ?? await this.startSession();
    return this.activeSessionCache;
  }

  /** ID of the current session. Whatever belongs to a session has to be searched only in this one. */
  async getSessionId(): Promise<number> {
    return (await this.getSettings()).id;
  }

  /** Lists every session, starting with the active one. */
  async findAll(): Promise<ExamSession[]> {
    return this.sessionSettingsRepository.find({ order: { id: 'DESC' } });
  }

  async findOne(id: number): Promise<ExamSession> {
    const session = Number.isInteger(id) ? await this.sessionSettingsRepository.findOneBy({ id }) : null;
    if(!session) {
      throw new NotFoundException(translate('errors.sessionSettings.notFound'));
    }
    return session;
  }

  /** Runs a function that reads the data of another session, such as a closed one. */
  runInSession<T>(session: ExamSession, fn: () => T): T {
    return this.sessionContext.run(session, fn);
  }

  /** Has to be called after the active session was replaced. */
  setActiveSession(session: ExamSession) {
    this.activeSessionCache = session;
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
    this.activeSessionCache = savedSettings;
    return savedSettings;
  }

  private async findActiveSession(): Promise<ExamSession | null> {
    return this.sessionSettingsRepository.findOne({ where: { closedAt: IsNull() }, order: { id: 'DESC' } });
  }

  /** Adds a session with default settings. The active one has to be closed first. */
  async startSession(manager: EntityManager = this.sessionSettingsRepository.manager): Promise<ExamSession> {
    const currentDate = stripTime(new Date());
    return manager.save(manager.create(ExamSession, {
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
      closedAt: null,
    }));
  }

}
