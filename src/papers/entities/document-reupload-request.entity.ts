import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Submission } from "../../grading/entities/submission.entity";
import { inclusiveDate } from "../../lib/utils";

@Entity()
export class DocumentReuploadRequest {

  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  documentName!: string;

  @Column({ type: 'varchar', nullable: true })
  comment!: string | null;

  @Column()
  deadline!: Date;

  @Column('int')
  submissionId!: number;

  @ManyToOne(() => Submission, (submission) => submission.documentReuploadRequests, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submissionId' })
  submission!: Submission;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date | null;

  isActive(): boolean {
    return !this.deletedAt && inclusiveDate(this.deadline).getTime() >= Date.now();
  }

}