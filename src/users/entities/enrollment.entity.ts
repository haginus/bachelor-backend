import { Expose } from "class-transformer";
import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn, VirtualColumn } from "typeorm";
import { FundingForm } from "../../lib/enums/funding-form.enum";
import { Topic } from "../../common/entities/topic.entity";
import { Application } from "../../offers/entities/application.entity";
import { Paper } from "../../papers/entities/paper.entity";
import { Submission } from "../../grading/entities/submission.entity";
import { ACTIVE_SESSION_ID_SQL } from "../../common/entities/exam-session.entity";
import { StudyProgram } from "./study-program.entity";
import { User } from "./user.entity";

/** A student's enrollment in a study program. Mirrors the FMI Identity enrollment, with the group flattened. */
@Entity('enrollments')
export class Enrollment {

  @PrimaryGeneratedColumn()
  id!: number;

  /** ID of the matching FMI Identity enrollment. Null until the enrollment is linked. */
  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true })
  identityId!: string | null;

  @Column('int')
  userId!: number;

  @ManyToOne(() => User, (user) => user.enrollments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  @Column('int')
  studyProgramId!: number;

  @ManyToOne(() => StudyProgram, (studyProgram) => studyProgram.enrollments, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'studyProgramId' })
  studyProgram!: StudyProgram;

  @Column({ type: 'varchar', length: 255 })
  groupName!: string;

  /** The year in which the student's cohort graduates */
  @Column('int')
  promotionYear!: number;

  @Expose({ groups: ['full'] })
  @Index()
  @Column({ type: 'varchar', length: 64 })
  enrollmentNumber!: string;

  @Expose({ groups: ['full'] })
  @Column('int')
  enrollmentYear!: number;

  /** Named `fundingType` in FMI Identity. */
  @Expose({ groups: ['full'] })
  @Column({ type: 'enum', enum: FundingForm, nullable: true })
  fundingForm!: FundingForm | null;

  /** Not available in FMI Identity. */
  @Expose({ groups: ['full'] })
  @Column({ type: 'float', nullable: true })
  generalAverage!: number | null;

  /** Whether the student has confirmed this enrollment and chosen their topics */
  @Expose({ groups: ['full'] })
  @Column({ default: false })
  validated!: boolean;

  /** Set when a session is closed in which the student passed the final examination */
  @Expose({ groups: ['full'] })
  @Column({ type: 'datetime', precision: 6, nullable: true })
  graduatedAt!: Date | null;

  @ManyToMany(() => Topic)
  @JoinTable({ name: 'enrollment_topics', joinColumn: { name: 'enrollmentId' }, inverseJoinColumn: { name: 'topicId' } })
  topics!: Topic[];

  @OneToMany(() => Application, (application) => application.enrollment)
  applications!: Application[];

  /** The papers from every session */
  @OneToMany(() => Paper, (paper) => paper.enrollment)
  papers!: Paper[];

  /** The registrations from every session */
  @OneToMany(() => Submission, (submission) => submission.enrollment)
  submissions!: Submission[];

  /** The paper from the current session. It is not a column, {@link EnrollmentsService} sets it. */
  paper?: Paper | null;

  /** Whether the student took part in a closed session. Also set by {@link EnrollmentsService}. */
  hasResults?: boolean;

  @VirtualColumn({
    query: (alias) => `
      SELECT COUNT(paper.id)
      FROM paper
      INNER JOIN submission ON submission.id = paper.submissionId
      WHERE
        paper.enrollmentId = ${alias}.id
        AND paper.deletedAt IS NULL
        AND submission.sessionId = ${ACTIVE_SESSION_ID_SQL}
    `,
    select: false,
    transformer: {
      to: () => null,
      from: (value: number) => value > 0,
    },
    type: 'int',
  })
  hasPaper!: boolean;

  @Expose({ groups: ['full'] })
  @CreateDateColumn()
  createdAt!: Date;

  @Expose({ groups: ['full'] })
  @UpdateDateColumn()
  updatedAt!: Date;

  @Expose({ groups: ['full'] })
  @DeleteDateColumn()
  deletedAt!: Date | null;

}
