import { inclusiveDate, isDateInInclusiveRange } from "../../lib/utils";
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

/**
 * An examination session, along with its settings. Only one is open at a time. The others are
 * closed and their data cannot change anymore.
 */
@Entity()
export class ExamSession {

  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  sessionName!: string;

  @Column()
  currentPromotion!: string;

  @Column()
  applyStartDate!: Date;

  @Column()
  applyEndDate!: Date;

  @Column()
  fileSubmissionStartDate!: Date;

  @Column()
  fileSubmissionEndDate!: Date;

  @Column()
  paperSubmissionEndDate!: Date;

  @Column()
  allowPaperGrading!: boolean;

  @Column({ type: 'datetime', nullable: true })
  writtenExamDate!: Date | null;

  @Column({ type: 'datetime', nullable: true })
  writtenExamDisputeEndDate!: Date | null;

  @Column({ default: false })
  writtenExamGradesPublic!: boolean;

  @Column({ default: false })
  writtenExamDisputedGradesPublic!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  /** Null for the active session */
  @Column({ type: 'datetime', precision: 6, nullable: true })
  closedAt!: Date | null;

  canApply() {
    return isDateInInclusiveRange(new Date(), this.applyStartDate, this.applyEndDate);
  }

  /** Students can also ask before the documents are submitted. */
  canRequestEquivalation() {
    return new Date() < inclusiveDate(this.fileSubmissionEndDate);
  }

  /** Students can look for a teacher earlier, but they only register in the year in which they finish their studies, or later. */
  canRegister(promotionYear: number) {
    return promotionYear <= Number(this.currentPromotion);
  }

  canUploadSecretaryFiles() {
    return isDateInInclusiveRange(new Date(), this.fileSubmissionStartDate, this.fileSubmissionEndDate);
  }

  canUploadPaperFiles() {
    return isDateInInclusiveRange(new Date(), this.fileSubmissionStartDate, this.paperSubmissionEndDate);
  }
}

/** SQL expression for the ID of the active session, for subqueries that cannot receive parameters */
export const ACTIVE_SESSION_ID_SQL = '(SELECT exam_session.id FROM exam_session WHERE exam_session.closedAt IS NULL)';
