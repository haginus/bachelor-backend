import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from "typeorm";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { gradeColumn } from "../../lib/grade-column";
import { Submission } from "./submission.entity";

/**
 * How a student did in a closed session. The grades are copied here so that the result stays the
 * same even if domains or the rules for passing change later.
 */
@Entity()
export class SubmissionResult {

  @PrimaryColumn()
  submissionId!: number;

  @OneToOne(() => Submission, submission => submission.result, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submissionId' })
  submission!: Submission;

  @Column()
  hasWrittenExam!: boolean;

  /** Null if the student was absent, or if there was no written exam */
  @Column(gradeColumn)
  writtenExamGrade!: number | null;

  /** Null if the student was absent */
  @Column(gradeColumn)
  paperGrade!: number | null;

  /** Null if a part is missing */
  @Column(gradeColumn)
  average!: number | null;

  @Column()
  isPromoted!: boolean;

  /** The part whose grade is from a previous session */
  @Column({ type: 'enum', enum: ExamPart, nullable: true })
  equivalatedPart!: ExamPart | null;

}
