import { Column, DeleteDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { Enrollment } from "../../users/entities/enrollment.entity";
import { WrittenExamGrade } from "./written-exam-grade.entity";
import { Expose } from "class-transformer";

@Entity()
export class Submission {
  
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  isSubmitted!: boolean;

  @Column({ nullable: true })
  submittedAt!: Date;

  @Column('int')
  @Index()
  enrollmentId!: number;

  // This is actually a OneToOne relation, but because of soft delete, we need to allow multiple submissions to be linked to the same enrollment
  @ManyToOne(() => Enrollment, (enrollment) => enrollment.submission, { onDelete: 'CASCADE', orphanedRowAction: 'soft-delete' })
  @JoinColumn({ name: 'enrollmentId' })
  enrollment!: Enrollment;

  @Expose({ groups: ['writtenExamGradesPublic', 'logs'] })
  @OneToOne(() => WrittenExamGrade, grade => grade.submission)
  writtenExamGrade!: WrittenExamGrade;

  @DeleteDateColumn()
  deletedAt!: Date | null;

}