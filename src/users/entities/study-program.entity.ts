import { StudyForm } from "../../lib/enums/study-form.enum";
import { Domain } from "./domain.entity";
import { Column, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, VirtualColumn } from "typeorm";
import { User } from "./user.entity";
import { Enrollment } from "./enrollment.entity";

@Entity('study_programs')
export class StudyProgram {
  @PrimaryGeneratedColumn()
  id!: number;

  /** ID of the matching FMI Identity study program. Null until the study program is linked. */
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true })
  identityId!: string | null;

  @Column()
  name!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  catalogName!: string | null;

  @Column()
  studyYears!: number;

  @Column({ type: "enum", enum: StudyForm })
  studyForm!: StudyForm;

  @ManyToOne(() => Domain, (domain) => domain.studyPrograms, { onDelete: 'CASCADE' })
  domain!: Domain;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'secretaryId' })
  secretary!: User | null;

  @OneToMany(() => Enrollment, (enrollment) => enrollment.studyProgram)
  enrollments!: Enrollment[];

  /** Students that have not graduated yet */
  @VirtualColumn({
    query: (alias) => `
      SELECT COUNT(enrollment.id)
      FROM enrollments enrollment
      WHERE enrollment.studyProgramId = ${alias}.id AND enrollment.deletedAt IS NULL AND enrollment.graduatedAt IS NULL
    `,
    select: false,
  })
  studentCount!: number;
}
