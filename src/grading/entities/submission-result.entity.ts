import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from "typeorm";
import { Submission } from "./submission.entity";

const gradeColumn = {
  type: 'decimal',
  precision: 4,
  scale: 2,
  nullable: true,
  transformer: {
    to: (value: number | null) => value,
    from: (value: string | null) => value === null ? null : Number(value),
  },
} as const;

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

}
