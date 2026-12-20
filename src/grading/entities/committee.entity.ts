import { AfterLoad, Column, Entity, JoinColumn, JoinTable, ManyToMany, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { CommitteeMember } from "./committee-member.entity";
import { CommitteeActivityDay } from "./committee-activity-day.entity";
import { Paper } from "../../papers/entities/paper.entity";
import { Domain } from "../../users/entities/domain.entity";
import { ExamSession } from "../../common/entities/exam-session.entity";
import { sortCommitteeMembers } from "../../lib/utils";

@Entity()
export class Committee {

  @PrimaryGeneratedColumn()
  id!: number;

  @Column('int')
  sessionId!: number;

  @ManyToOne(() => ExamSession)
  @JoinColumn({ name: 'sessionId' })
  session!: ExamSession;

  @Column()
  name!: string;

  @Column({ type: 'int', default: 15 })
  paperPresentationTime!: number;

  @Column({ default: false })
  publicScheduling!: boolean;

  @Column({ default: false })
  finalGrades!: boolean;

  @ManyToMany(() => Domain, { cascade: true })
  @JoinTable({ name: 'committee_domains', inverseJoinColumn: { name: 'domainId' } })
  domains!: Domain[];

  @OneToMany(() => CommitteeMember, member => member.committee, { cascade: true })
  members!: CommitteeMember[];

  @OneToMany(() => CommitteeActivityDay, activityDay => activityDay.committee, { cascade: true })
  activityDays!: CommitteeActivityDay[];

  @OneToMany(() => Paper, paper => paper.committee, { cascade: true })
  papers!: Paper[];

  @AfterLoad()
  _afterLoad() {
    if(this.members) {
      sortCommitteeMembers(this.members);
    }
  }
}