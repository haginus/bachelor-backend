import { Injectable } from "@nestjs/common";
import { DataSource, Equal, In, IsNull, Or } from "typeorm";
import { Committee } from "../entities/committee.entity";
import { Paper } from "../../papers/entities/paper.entity";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { ImportResponse } from "../../lib/interfaces/import-response.interface";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { Offer } from "../../offers/entities/offer.entity";
import { ImportJobsService } from "../../common/services/import-jobs.service";
import { translate } from '../../i18n/translate';

@Injectable()
export class PaperAutoAssignService {
  
  constructor(
    private readonly dataSource: DataSource,
    private readonly importJobsService: ImportJobsService,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  async autoAssignPapers(): Promise<ImportResponse<Paper, Paper>> {
    const sessionId = await this.sessionSettingsService.getSessionId();
    const committees = await this.dataSource.manager.find(Committee, {
      where: { sessionId },
      relations: {
        papers: true,
        domains: true,
        members: { teacher: true },
      }
    });
    const topicIdsByTeacher = await this.findTopicIdsByTeacher(committees, sessionId);
    const committeeWrappers = committees.map(committee => {
      const topicIds = new Set<number>();
      committee.members.forEach(member => {
        topicIdsByTeacher.get(member.teacherId)?.forEach(topicId => topicIds.add(topicId));
      });
      return {
        id: committee.id,
        committee,
        topicIds,
        addedPaperIds: [] as number[],
        totalPaperCount: committee.papers.length,
      };
    });
    const papers = await this.dataSource.manager.find(Paper, {
      where: {
        submission: {
          sessionId,
          isSubmitted: true,
          isValid: Or(IsNull(), Equal(true)),
          equivalatedPart: Or(IsNull(), Equal(ExamPart.WrittenExam)),
        },
        committeeId: IsNull(),
        type: In(['bachelor', 'diploma']),
      },
      relations: {
        topics: true,
        teacher: true,
        enrollment: {
          user: true,
          studyProgram: { domain: true },
        },
        submission: true,
      }
    });
    const importJob = this.importJobsService.createJob(papers, async (paper) => {
      const paperTopicIds = paper.topics.map(topic => topic.id);
      const compatibleCommittees = committeeWrappers.filter(wrapper => {
        const teacherInCommittee = wrapper.committee.members.some(member => member.teacher.id === paper.teacher.id);
        const domainCompatible = wrapper.committee.domains.some(domain => domain.id === paper.enrollment.studyProgram.domain.id);
        const topicCompatible = paperTopicIds.some(topicId => wrapper.topicIds.has(topicId));
        return !teacherInCommittee && domainCompatible && topicCompatible;
      });
      if(compatibleCommittees.length == 0) {
        throw new Error(translate('errors.committees.noCompatibleCommittee'));
      }
      const minPaperCount = Math.min(...compatibleCommittees.map(wrapper => wrapper.totalPaperCount));
      const leastBusyCommittee = compatibleCommittees.find(wrapper => wrapper.totalPaperCount === minPaperCount)!;
      paper.committeeId = leastBusyCommittee.id;
      paper.committee = leastBusyCommittee.committee;
      leastBusyCommittee.addedPaperIds.push(paper.id);
      leastBusyCommittee.totalPaperCount++;
      await this.dataSource.manager.update(Paper, { id: paper.id }, { committeeId: leastBusyCommittee.id });
      return { result: 'updated', data: paper };
    });
    return importJob.getStatus();
  }

  /** The topics that the committee members work with in this session, based on their offers and papers */
  private async findTopicIdsByTeacher(committees: Committee[], sessionId: number): Promise<Map<number, Set<number>>> {
    const topicIds = new Map<number, Set<number>>();
    const teacherId = In(committees.flatMap(committee => committee.members.map(member => member.teacherId)));
    const offers = await this.dataSource.manager.find(Offer, {
      where: { sessionId, teacher: { id: teacherId } },
      relations: { topics: true, teacher: true },
    });
    const papers = await this.dataSource.manager.find(Paper, {
      where: { teacherId, submission: { sessionId } },
      relations: { topics: true, teacher: true },
    });
    for(const { teacher, topics } of [...offers, ...papers]) {
      const teacherTopicIds = topicIds.get(teacher.id) ?? new Set();
      topics.forEach(topic => teacherTopicIds.add(topic.id));
      topicIds.set(teacher.id, teacherTopicIds);
    }
    return topicIds;
  }
}
