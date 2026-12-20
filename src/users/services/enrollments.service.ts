import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, In, IsNull, Not, Repository } from "typeorm";
import { Enrollment } from "../entities/enrollment.entity";
import { User } from "../entities/user.entity";
import { EnrollmentDto } from "../dto/enrollment.dto";
import { UserEnrollmentDto } from "../dto/save-user.dto";
import { Application } from "../../offers/entities/application.entity";
import { Submission } from "../../grading/entities/submission.entity";
import { StudyProgramsService } from "./study-programs.service";
import { DocumentsService } from "../../papers/services/documents.service";
import { RequiredDocumentsService } from "../../papers/services/required-documents.service";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { Paper } from "../../papers/entities/paper.entity";
import { LoggerService } from "../../common/services/logger.service";
import { LogName } from "../../lib/enums/log-name.enum";
import { UserType } from "../../lib/enums/user-type.enum";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { translate } from "../../i18n/translate";

@Injectable()
export class EnrollmentsService {

  constructor(
    @InjectRepository(Enrollment) private readonly enrollmentsRepository: Repository<Enrollment>,
    private readonly dataSource: DataSource,
    private readonly studyProgramsService: StudyProgramsService,
    private readonly documentsService: DocumentsService,
    private readonly requiredDocumentsService: RequiredDocumentsService,
    private readonly loggerService: LoggerService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  async findOne(id: number): Promise<Enrollment> {
    const enrollment = await this.enrollmentsRepository.findOne({
      where: { id },
      relations: {
        user: true,
        studyProgram: { domain: true },
      },
    });
    if(!enrollment) {
      throw new NotFoundException();
    }
    await this.loadSessionDetails([enrollment]);
    return enrollment;
  }

  /** Sets the paper that each enrollment has in the current session, and whether it has results from closed ones. */
  async loadSessionDetails(enrollments: Enrollment[]): Promise<void> {
    if(enrollments.length === 0) return;
    const enrollmentId = In(enrollments.map(({ id }) => id));
    const papers = await this.dataSource.getRepository(Paper).find({
      where: {
        enrollmentId,
        submission: { sessionId: await this.sessionSettingsService.getSessionId() },
      },
      relations: { submission: true },
    });
    const papersByEnrollment = new Map(papers.map(paper => [paper.enrollmentId, paper]));
    for(const enrollment of enrollments) {
      enrollment.paper = papersByEnrollment.get(enrollment.id) ?? null;
    }
    await this.loadResults(enrollments);
  }

  /** Sets whether each enrollment has results from closed sessions. */
  async loadResults(enrollments: Enrollment[]): Promise<void> {
    if(enrollments.length === 0) return;
    const enrollmentId = In(enrollments.map(({ id }) => id));
    const submissionsWithResults = await this.dataSource.getRepository(Submission).find({
      select: { id: true, enrollmentId: true },
      where: { enrollmentId, result: { submissionId: Not(IsNull()) } },
    });
    const enrollmentsWithResults = new Set(submissionsWithResults.map(submission => submission.enrollmentId));
    for(const enrollment of enrollments) {
      enrollment.hasResults = enrollmentsWithResults.has(enrollment.id);
    }
  }

  /** A user can have a single active enrollment in each study program. */
  private async checkNotEnrolled(userId: number, studyProgramId: number, manager: EntityManager, ignoredId?: number) {
    const enrollments = await manager.findBy(Enrollment, { userId, studyProgramId });
    if(enrollments.some(enrollment => !enrollment.graduatedAt && enrollment.id !== ignoredId)) {
      throw new BadRequestException(translate('errors.enrollments.alreadyEnrolled'));
    }
  }

  private checkNotManagedByIdentity(user: User) {
    if(user.identityId) {
      throw new BadRequestException(translate('errors.users.managedByIdentity'));
    }
  }

  async create(userId: number, dto: EnrollmentDto, requestUser?: RequestUser, manager?: EntityManager): Promise<Enrollment> {
    const studyProgram = await this.studyProgramsService.findOne(dto.studyProgramId);
    const create = async (manager: EntityManager) => {
      const user = await manager.findOneBy(User, { id: userId });
      if(!user) {
        throw new NotFoundException(translate('errors.users.notFound'));
      }
      this.checkNotManagedByIdentity(user);
      await this.checkNotEnrolled(userId, studyProgram.id, manager);
      const enrollment = await manager.save(manager.create(Enrollment, { ...dto, userId, studyProgramId: studyProgram.id }));
      if(!user.roles.includes(UserType.Student)) {
        await manager.update(User, userId, { roles: [...user.roles, UserType.Student] });
      }
      await this.loggerService.log({ name: LogName.UserUpdated, userId, meta: { enrollmentId: enrollment.id, payload: { enrollment: dto } } }, { user: requestUser, manager });
      return enrollment;
    };
    const enrollment = await (manager ? create(manager) : this.dataSource.transaction(create));
    // The caller's transaction may not be committed yet
    return manager ? enrollment : this.findOne(enrollment.id);
  }

  async update(userId: number, id: number, dto: EnrollmentDto, requestUser?: RequestUser): Promise<EnrollmentUpdateResult> {
    const enrollment = await this.findOneOfUser(userId, id);
    this.checkNotManagedByIdentity(enrollment.user);
    return this.save(enrollment, dto, requestUser);
  }

  private async findOneOfUser(userId: number, id: number): Promise<Enrollment> {
    const enrollment = await this.findOne(id);
    if(enrollment.userId !== userId) {
      throw new NotFoundException();
    }
    return enrollment;
  }

  private async save(enrollment: Enrollment, changes: EnrollmentDto, requestUser?: RequestUser): Promise<EnrollmentUpdateResult> {
    await this.dataSource.transaction(manager => this.saveChanges(enrollment, changes, manager, requestUser));
    const documentsGenerated = await this.refreshDocuments([enrollment]);
    return { result: await this.findOne(enrollment.id), documentsGenerated };
  }

  private async saveChanges(enrollment: Enrollment, changes: EnrollmentDto, manager: EntityManager, requestUser?: RequestUser) {
    const { id, userId } = enrollment;
    if(this.isLocked(enrollment)) {
      throw new BadRequestException(translate('errors.enrollments.validatedPaperReadOnly'));
    }
    if(changes.studyProgramId !== enrollment.studyProgramId) {
      await this.studyProgramsService.findOne(changes.studyProgramId);
      await this.checkNotEnrolled(userId, changes.studyProgramId, manager, id);
    }
    await manager.update(Enrollment, id, changes);
    await this.loggerService.log({ name: LogName.UserUpdated, userId, meta: { enrollmentId: id, payload: { enrollment: changes } } }, { user: requestUser, manager });
  }

  /** Makes the enrollments of a user match the list: the ones that are not in it are removed. */
  async replaceAll(user: User, dtos: UserEnrollmentDto[], manager: EntityManager, requestUser?: RequestUser): Promise<boolean> {
    let hasChanges = false;
    const findExisting = (id: number) => user.enrollments.find(enrollment => enrollment.id === id);
    if(dtos.some(({ id }) => id && !findExisting(id))) {
      throw new NotFoundException();
    }
    // Remove first: a student can have a single active enrollment in a study program
    for(const enrollment of user.enrollments.filter(({ id }) => !dtos.some(dto => dto.id === id))) {
      if(!await this.remove(enrollment, manager, requestUser)) {
        throw new BadRequestException(translate('errors.enrollments.hasHistory'));
      }
      hasChanges = true;
    }
    for(const { id, ...dto } of dtos) {
      if(!id) {
        await this.create(user.id, dto, requestUser, manager);
        hasChanges = true;
        continue;
      }
      const enrollment = findExisting(id)!;
      if((Object.keys(dto) as (keyof EnrollmentDto)[]).some(field => dto[field] !== undefined && dto[field] !== enrollment[field])) {
        await this.saveChanges(enrollment, dto, manager, requestUser);
        hasChanges = true;
      }
    }
    return hasChanges;
  }

  /** Removes the enrollments of a user that is deleted. Those with papers in closed sessions are kept. */
  async removeAll(user: User, manager: EntityManager, requestUser?: RequestUser): Promise<void> {
    for(const enrollment of user.enrollments) {
      await this.remove(enrollment, manager, requestUser);
    }
  }

  /** Returns false if the enrollment is needed by a paper from a closed session. */
  private async remove(enrollment: Enrollment, manager: EntityManager, requestUser?: RequestUser): Promise<boolean> {
    if(enrollment.paper) {
      throw new BadRequestException(translate('errors.enrollments.hasPaper'));
    }
    if(await manager.existsBy(Paper, { enrollmentId: enrollment.id })) {
      return false;
    }
    await this.archive(enrollment.id, manager);
    await this.loggerService.log({ name: LogName.UserUpdated, userId: enrollment.userId, meta: { enrollmentId: enrollment.id, removed: true } }, { user: requestUser, manager });
    return true;
  }

  /** Hides an enrollment, along with what depends on it. Its paper has to be removed first. */
  async archive(id: number, manager: EntityManager): Promise<void> {
    await manager.delete(Application, { enrollmentId: id });
    await manager.softDelete(Submission, { enrollmentId: id });
    await manager.softDelete(Enrollment, id);
  }

  /** Once a paper is validated, the data printed in its documents cannot change anymore. */
  isLocked(enrollment: Enrollment): boolean {
    return !enrollment.graduatedAt && !!enrollment.paper && enrollment.paper.submission.isValid !== null;
  }

  /** Generates again the documents that are outdated. Returns whether there were any. */
  async refreshDocuments(enrollments: Enrollment[]): Promise<boolean> {
    let documentsGenerated = false;
    for(const { paper } of enrollments) {
      if(!paper || paper.submission.isValid !== null) continue;
      await this.requiredDocumentsService.updateRequiredDocumentsForPaper(paper.id);
      const documents = await this.documentsService.generatePaperDocuments(paper.id);
      documentsGenerated ||= documents.length > 0;
    }
    return documentsGenerated;
  }

}

export interface EnrollmentUpdateResult {
  result: Enrollment;
  documentsGenerated: boolean;
}
