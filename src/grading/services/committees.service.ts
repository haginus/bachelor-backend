import { BadRequestException, ForbiddenException, Injectable, NotFoundException, StreamableFile } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FindOptionsRelations, In, Repository, DataSource } from "typeorm";
import { Committee } from "../entities/committee.entity";
import { CommitteeDto } from "../dto/committee.dto";
import { DomainsService } from "../../users/services/domains.service";
import { CommitteeMemberRole } from "../../lib/enums/committee-member-role.enum";
import { UsersService } from "../../users/services/users.service";
import { CommitteeMember } from "../entities/committee-member.entity";
import { getContentDispositionHeader, inclusiveDate, indexArray } from "../../lib/utils";
import { Paper } from "../../papers/entities/paper.entity";
import { PaperGrade } from "../entities/paper-grade.entity";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { UserType } from "../../lib/enums/user-type.enum";
import { GradePaperDto } from "../dto/grade-paper.dto";
import { DocumentGenerationService } from "../../document-generation/services/document-generation.service";
import { SchedulePapersDto } from "../dto/schedule-papers.dto";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { LoggerService } from "../../common/services/logger.service";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { LogName } from "../../lib/enums/log-name.enum";
import { translate } from '../../i18n/translate';

@Injectable()
export class CommitteesService {
  
  constructor(
    @InjectRepository(Committee) private readonly committeesRepository: Repository<Committee>,
    @InjectRepository(CommitteeMember) private readonly committeeMembersRepository: Repository<CommitteeMember>,
    private readonly domainsService: DomainsService,
    private readonly usersService: UsersService,
    private readonly documentGenerationService: DocumentGenerationService,
    private readonly dataSource: DataSource,
    private readonly loggerService: LoggerService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  private readonly defaultRelations: FindOptionsRelations<Committee> = {
    domains: true,
    members: {
      teacher: true,
    },
    activityDays: true,
    papers: true,
  };

  async findAll(): Promise<Committee[]> {
    return this.committeesRepository.find({
      where: { sessionId: await this.sessionSettingsService.getSessionId() },
      relations: this.defaultRelations,
    });
  }

  async findByTeacher(teacherId: number): Promise<Committee[]> {
    return this.committeesRepository.find({
      relations: this.defaultRelations,
      where: {
        sessionId: await this.sessionSettingsService.getSessionId(),
        members: {
          teacher: { id: teacherId },
        },
      },
    });
  }

  async findOne(id: number, user?: RequestUser): Promise<Committee> {
    const committee = await this.committeesRepository.findOne({
      where: { id, sessionId: await this.sessionSettingsService.getSessionId() },
      relations: {
        ...this.defaultRelations,
        domains: {
          studyPrograms: true,
        },
        papers: {
          enrollment: {
            user: true,
            studyProgram: {
              domain: true,
            },
          },
          submission: { documents: true },
          teacher: true,
          grades: {
            committeeMember: {
              teacher: true
            },
          }
        }
      },
    });
    if(!committee) {
      throw new NotFoundException();
    }
    if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary) {
      this.checkCommitteeMembership(committee, user);
    }
    return committee;
  }

  private async _findOneMin(id: number, user?: RequestUser): Promise<Committee> {
    const committee = await this.committeesRepository.findOne({
      where: { id, sessionId: await this.sessionSettingsService.getSessionId() },
      relations: {
        ...this.defaultRelations,
        domains: {
          studyPrograms: true,
        },
      },
    });
    if(!committee) {
      throw new NotFoundException();
    }
    if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary) {
      this.checkCommitteeMembership(committee, user);
    }
    return committee;
  }

  private checkCommitteeMembership(committee: Committee, user: RequestUser, additionalRights?: MembershipRights[]): CommitteeMember {
    const rightChecks: Record<MembershipRights, (member: CommitteeMember) => boolean> = {
      canGrade: (member) => member.role !== CommitteeMemberRole.Secretary,
      canSchedule: (member) => member.role === CommitteeMemberRole.President || member.role === CommitteeMemberRole.Secretary,
      canMarkGradesFinal: (member) => member.role === CommitteeMemberRole.President || member.role === CommitteeMemberRole.Secretary,
      canGenerateFiles: (member) => member.role === CommitteeMemberRole.President || member.role === CommitteeMemberRole.Secretary,
    };
    const member = committee.members.find(m => m.teacher.id === user.id);
    if(!member) {
      throw new ForbiddenException();
    }
    additionalRights?.forEach(right => {
      const check = rightChecks[right];
      if(!check(member)) {
        throw new ForbiddenException();
      }
    });
    return member;
  }

  private async getDtoRelations(dto: CommitteeDto) {
    let presidentCount = 0, secretaryCount = 0, memberCount = 0;
    dto.members.forEach(member => {
      switch(member.role) {
        case CommitteeMemberRole.President:
          presidentCount++;
          break;
        case CommitteeMemberRole.Secretary:
          secretaryCount++;
          break;
        case CommitteeMemberRole.Member:
          memberCount++;
          break;
      }
    });
    if(presidentCount !== 1 || secretaryCount !== 1 || memberCount < 2) {
      throw new BadRequestException(translate('errors.committees.invalidComposition'));
    }
    const domains = await this.domainsService.findAllByIds(dto.domainIds);
    if(!domains.every(domain => domain.type === domains[0].type)) {
      throw new BadRequestException(translate('errors.committees.mixedDomainTypes'));
    }
    const teachers = await this.usersService.findAllByIdsWithRole(dto.members.map(m => m.teacherId), UserType.Teacher);
    const teacherIndex = indexArray(teachers, t => t.id);
    const members = dto.members.map(memberDto => {
      const teacher = teacherIndex[memberDto.teacherId];
      const member = this.committeeMembersRepository.create({
        role: memberDto.role,
        teacher,
      });
      return member;
    });
    return { 
      members,
      domains,
    };
  }

  async create(dto: CommitteeDto): Promise<Committee> {
    const relations = await this.getDtoRelations(dto);
    const committee = this.committeesRepository.create({
      ...dto,
      ...relations,
      sessionId: await this.sessionSettingsService.getSessionId(),
    });
    return this.committeesRepository.save(committee);
  }

  async update(id: number, dto: CommitteeDto): Promise<Committee> {
    const committee = await this._findOneMin(id);
    const relations = await this.getDtoRelations(dto);
    Object.assign(committee, dto, relations);
    return this.committeesRepository.save(committee);
  }

  async markGradesFinal(id: number, finalGrades = true, user?: RequestUser): Promise<Committee> {
    const committee = await this._findOneMin(id);
    if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary) {
      this.checkCommitteeMembership(committee, user, ['canMarkGradesFinal']);
      if(user.type === UserType.Teacher && finalGrades === false) {
        throw new ForbiddenException(translate('errors.committees.teacherCannotReopenGrading'));
      }
    }
    if(committee.finalGrades === finalGrades) {
      throw new BadRequestException(translate('errors.committees.gradingStateUnchanged'));
    }
    committee.finalGrades = finalGrades;
    return this.committeesRepository.save(committee);
  }

  async setPapers(id: number, paperIds: number[], user?: RequestUser): Promise<Committee> {
    const committee = await this._findOneMin(id);
    const domainSet = new Set(committee.domains.map(d => d.id));
    const papersSet = new Set(paperIds);
    const papers = await this.dataSource.getRepository(Paper).find({
      where: { id: In(paperIds), submission: { sessionId: committee.sessionId } },
      relations: {
        committee: true,
        enrollment: { studyProgram: { domain: true } },
        submission: true,
      }
    });
    if(papers.length !== paperIds.length) {
      throw new NotFoundException(translate('errors.committees.papersNotFound'));
    }
    if(papers.some(paper => !paper.submission.isSubmitted)) {
      throw new BadRequestException(translate('errors.committees.papersNotRegistered'));
    }
    if(papers.some(paper => !domainSet.has(paper.enrollment.studyProgram.domain.id))) {
      throw new BadRequestException(translate('errors.committees.paperDomainMismatch'));
    }
    if(papers.some(paper => paper.submission.isValid === false)) {
      throw new BadRequestException(translate('errors.committees.invalidPapers'));
    }
    if(papers.some(paper => paper.submission.equivalatedPart === ExamPart.Paper)) {
      throw new BadRequestException(translate('errors.committees.equivalatedPapers'));
    }
    const newPapers = papers.filter(paper => !paper.committee);
    const movedPapers = papers.filter(paper => paper.committee && paper.committee.id !== committee.id);
    const removedPapers = committee.papers.filter(paper => !papersSet.has(paper.id));
    const committeePapers = [...newPapers, ...movedPapers];
    await this.dataSource.transaction(async manager => {
      await manager.delete(PaperGrade, { paperId: In([...movedPapers, ...removedPapers].map(p => p.id)) });
      if(removedPapers.length > 0) {
        await manager.update(Paper, { id: In(removedPapers.map(p => p.id)) }, { committee: null, scheduledGrading: null, updatedAt: new Date() });
        for (const paper of removedPapers) {
          await this.loggerService.log({ name: LogName.PaperUnassigned, paperId: paper.id, meta: { fromCommitteeId: committee.id } }, { user, manager });
        }
      }
      if(committeePapers.length > 0) {
        await manager.update(Paper, { id: In(committeePapers.map(p => p.id)) }, { committee, scheduledGrading: null, updatedAt: new Date() });
        for (const paper of committeePapers) {
          await this.loggerService.log({ name: LogName.PaperAssigned, paperId: paper.id, meta: { committeeId: committee.id } }, { user, manager });
        }
      }
    });
    return this._findOneMin(id);
  }

  async schedulePapers(dto: SchedulePapersDto, user: RequestUser): Promise<Committee> {
    const committee = await this._findOneMin(dto.committeeId);
    this.checkCommitteeMembership(committee, user, ['canSchedule']);
    const paperIndex = indexArray(committee.papers, p => p.id);
    const updates: Partial<Paper>[] = [];
    dto.papers?.forEach(paperDto => {
      const paper = paperIndex[paperDto.paperId];
      if(!paper) {
        throw new BadRequestException(translate('errors.committees.paperIdNotAssigned', { paperId: paperDto.paperId }));
      }
      if(
        paperDto.scheduledGrading && 
        !committee.activityDays.find(day => (
          day.startTime.getTime() <= paperDto.scheduledGrading!.getTime() && 
          paperDto.scheduledGrading!.getTime() < inclusiveDate(day.startTime).getTime()
        ))
      ) {
        throw new BadRequestException(translate('errors.committees.scheduleOutsideActivityDays', { paperId: paperDto.paperId }));
      }
      updates.push({
        id: paper.id,
        scheduledGrading: paperDto.scheduledGrading ?? null,
      });
    });
    await this.dataSource.manager.transaction(async manager => {
      committee.publicScheduling = dto.publicScheduling ?? committee.publicScheduling;
      committee.paperPresentationTime = dto.paperPresentationTime ?? committee.paperPresentationTime;
      await manager.save(committee);
      for(const update of updates) {
        await manager.update(Paper, { id: update.id }, { scheduledGrading: update.scheduledGrading });
      }
    });
    return this._findOneMin(dto.committeeId);
  }

  async gradePaper(dto: GradePaperDto, user: RequestUser): Promise<PaperGrade> {
    const committee = await this._findOneMin(dto.committeeId);
    const committeeMember = this.checkCommitteeMembership(committee, user, ['canGrade']);
    const paper = committee.papers.find(p => p.id === dto.paperId);
    if(!paper) {
      throw new BadRequestException(translate('errors.committees.paperNotAssigned'));
    }
    if(committee.finalGrades) {
      throw new BadRequestException(translate('errors.committees.gradingFinalised'));
    }
    const grade = this.dataSource.manager.getRepository(PaperGrade).create({
      forPaper: dto.forPaper,
      forPresentation: dto.forPresentation,
      paper,
      committeeMember,
    });
    return this.dataSource.manager.transaction(async manager => {
      await this.loggerService.log({
        name: LogName.PaperGraded,
        paperId: paper.id,
        meta: {
          payload: { forPaper: dto.forPaper, forPresentation: dto.forPresentation  },
        },
      }, { user, manager });
      return manager.save(grade);
    });
  }

  async generateCommitteeFile(committeeId: number, fileName: string, user?: RequestUser): Promise<StreamableFile> {
    const committee = await this._findOneMin(committeeId, user);
    const checkCanGenerateFiles = () => {
      if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary) {
        this.checkCommitteeMembership(committee, user, ['canGenerateFiles']);
      }
    }
    switch(fileName) {
      case 'catalog_pdf':
        checkCanGenerateFiles();
        return new StreamableFile(await this.documentGenerationService.generateCommitteeCatalogPdf(committeeId), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader(`${committee.name} - Catalog.pdf`),
        });
      case 'catalog_docx':
        checkCanGenerateFiles();
        return new StreamableFile(await this.documentGenerationService.generateCommitteeCatalogDocx(committeeId), {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          disposition: getContentDispositionHeader(`${committee.name} - Catalog.docx`),
        });
      case 'final_catalog_pdf':
        checkCanGenerateFiles();
        return new StreamableFile(await this.documentGenerationService.generateCommitteeFinalCatalogPdf(committeeId), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader(`${committee.name} - Catalog final.pdf`),
        });
      case 'student_assignation_pdf':
        return new StreamableFile(await this.documentGenerationService.generateCommitteeStudentAssignationPdf([committeeId]), {
          type: 'application/pdf',
          disposition: getContentDispositionHeader(`${committee.name} - Programare studenți.pdf`),
        });
      case 'student_assignation_xlsx':
        return new StreamableFile(await this.documentGenerationService.generateCommitteeStudentAssignationXlsx([committeeId]), {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          disposition: getContentDispositionHeader(`${committee.name} - Programare studenți.xlsx`),
        });
      case 'paper_documents_zip':
        return new StreamableFile(
          await this.documentGenerationService.generatePaperDocumentsArchive(
            committee.papers.map(p => p.id),
            { documentNames: ['paper', 'plagiarism_report', 'committee_report', 'committee_turnitin'] }
          ),
          {
            type: 'application/zip',
            disposition: getContentDispositionHeader(`${committee.name} - Documente lucrări.zip`),
          }
        );
      default:
        throw new BadRequestException(translate('errors.files.invalidName'));
    }
  }

  async delete(id: number): Promise<void> {
    const committee = await this._findOneMin(id);
    await this.committeesRepository.remove(committee);
  }
}

type MembershipRights = 'canGrade' | 'canSchedule' | 'canMarkGradesFinal' | 'canGenerateFiles';
