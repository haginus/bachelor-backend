import { Topic } from "../../common/entities/topic.entity";
import { PaperType } from "../../lib/enums/paper-type.enum";
import { User } from "../../users/entities/user.entity";
import { Enrollment } from "../../users/entities/enrollment.entity";
import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Expose } from "class-transformer";
import { PaperGrade } from "../../grading/entities/paper-grade.entity";
import { Committee } from "../../grading/entities/committee.entity";
import { Submission } from "../../grading/entities/submission.entity";
import { truncateNumber } from "../../lib/utils";

@Entity()
export class Paper {
  
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  title!: string;

  @Column({ type: 'varchar', length: 1024 })
  description!: string;

  @Column({ type: 'enum', enum: PaperType })
  type!: PaperType;

  @Column({ type: 'datetime', nullable: true })
  scheduledGrading!: Date | null;

  @Column('int')
  @Index()
  enrollmentId!: number;

  @Column('int', { nullable: true })
  teacherId!: number;

  @Column('int', { nullable: true })
  committeeId!: number;

  @ManyToMany(() => Topic, { onDelete: 'CASCADE' })
  @JoinTable({ name: 'paper_topics' })
  topics!: Topic[];

  @ManyToOne(() => Enrollment, (enrollment) => enrollment.papers, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrollmentId' })
  enrollment!: Enrollment;

  /** The registration the paper belongs to. It also tells the session of the paper. */
  @Column('int')
  @Index()
  submissionId!: number;

  // This is actually a OneToOne relation, but because of soft delete, we need to allow multiple papers to be linked to the same submission
  @ManyToOne(() => Submission, (submission) => submission.paper, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submissionId' })
  submission!: Submission;

  @ManyToOne(() => User, (teacher) => teacher.papers, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'teacherId' })
  teacher!: User;

  @ManyToOne(() => Committee, committee => committee.papers, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'committeeId' })
  committee!: Committee | null;

  @OneToMany(() => PaperGrade, paperGrade => paperGrade.paper)
  grades!: PaperGrade[];

  @Expose()
  get gradeAverage(): number | null | undefined {
    if(!this.grades) {
      return undefined;
    }
    const sum = this.grades.reduce((acc, { forPaper, forPresentation }) => acc + (forPaper + forPresentation) / 2, 0);
    return this.grades.length > 0 ? truncateNumber(sum / this.grades.length, 2) : null;
  }

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;

}
