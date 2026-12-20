import { DomainType } from "../../lib/enums/domain-type.enum";
import { PaperType } from "../../lib/enums/paper-type.enum";
import { Column, Entity, OneToMany, PrimaryGeneratedColumn, VirtualColumn } from "typeorm";
import { ACTIVE_SESSION_ID_SQL } from "../../common/entities/exam-session.entity";
import { StudyProgram } from "./study-program.entity";
import { Offer } from "../../offers/entities/offer.entity";

@Entity('domains')
export class Domain {
  @PrimaryGeneratedColumn()
  id!: number;

  /** ID of the matching FMI Identity domain. Null until the domain is linked. */
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true })
  identityId!: string | null;

  @Column()
  name!: string;

  @Column({ type: "enum", enum: DomainType })
  type!: DomainType;

  /** Not available in FMI Identity, so it is missing until an administrator sets it. */
  @Column({ type: "enum", enum: PaperType, nullable: true })
  paperType!: PaperType | null;

  @Column()
  hasWrittenExam!: boolean;

  @OneToMany(() => StudyProgram, (studyProgram) => studyProgram.domain, { cascade: true })
  studyPrograms!: StudyProgram[];

  @OneToMany(() => Offer, (offer) => offer.domain)
  offers!: Offer[];

  /** Students that have not graduated yet */
  @VirtualColumn({
    query: (alias) => `
      SELECT COUNT(enrollment.id)
      FROM enrollments enrollment
      INNER JOIN study_programs studyProgram ON studyProgram.id = enrollment.studyProgramId
      WHERE studyProgram.domainId = ${alias}.id AND enrollment.deletedAt IS NULL AND enrollment.graduatedAt IS NULL
    `,
    select: false,
  })
  studentCount!: number;

  @VirtualColumn({
    query: (alias) => `
      SELECT COUNT(offer.id)
      FROM offer
      WHERE offer.domainId = ${alias}.id AND offer.sessionId = ${ACTIVE_SESSION_ID_SQL}
    `,
    select: false,
  })
  offerCount!: number;
}