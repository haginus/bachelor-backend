import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { EquivalationStatus } from "../../lib/enums/equivalation-status.enum";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { gradeColumn } from "../../lib/grade-column";
import { User } from "../../users/entities/user.entity";
import { Submission } from "./submission.entity";

/**
 * A request to use the grade of an examination part that the student passed in a previous session.
 * Once it is approved, the grade is copied to the submission.
 */
@Entity()
export class EquivalationRequest {

  @PrimaryGeneratedColumn()
  id!: number;

  /** The registration in which the grade would be used */
  @Column('int')
  @Index()
  submissionId!: number;

  @ManyToOne(() => Submission, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submissionId' })
  submission!: Submission;

  @Column({ type: 'enum', enum: ExamPart })
  part!: ExamPart;

  @Column({ ...gradeColumn, nullable: false })
  grade!: number;

  @Column({ type: 'enum', enum: EquivalationStatus, default: EquivalationStatus.Pending })
  status!: EquivalationStatus;

  /** The registration in which the part was passed. Null if that session is not in the platform. */
  @Column('int', { nullable: true })
  sourceSubmissionId!: number | null;

  @ManyToOne(() => Submission, { nullable: true })
  @JoinColumn({ name: 'sourceSubmissionId' })
  sourceSubmission!: Submission | null;

  /** Name of the session in which the part was passed */
  @Column({ type: 'varchar', length: 255 })
  sourceSessionName!: string;

  /** Why it was rejected */
  @Column({ type: 'varchar', length: 1024, nullable: true })
  comment!: string | null;

  @Column('int', { nullable: true })
  reviewedById!: number | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reviewedById' })
  reviewedBy!: User | null;

  @Column({ type: 'datetime', precision: 6, nullable: true })
  reviewedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

}
