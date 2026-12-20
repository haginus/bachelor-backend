import { Exclude, Expose } from "class-transformer";
import { UserType } from "../../lib/enums/user-type.enum";
import { Column, CreateDateColumn, Entity, Index, OneToMany, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn, VirtualColumn } from "typeorm";
import { Profile } from "./profile.entity";
import { Offer } from "../../offers/entities/offer.entity";
import { Paper } from "../../papers/entities/paper.entity";
import { CommitteeMember } from "../../grading/entities/committee-member.entity";
import { CivilStatus } from "../../lib/enums/civil-status.enum";
import { APP_LANGUAGES, DEFAULT_LANGUAGE } from "../../i18n/types";
import type { AppLocaleId } from "../../i18n/types";
import { Address } from "./address.embedded";
import { PlaceOfBirth } from "./place-of-birth.embedded";
import { ACTIVE_SESSION_ID_SQL } from "../../common/entities/exam-session.entity";
import { Enrollment } from "./enrollment.entity";

/**
 * A person. Mirrors the FMI Identity user: one row per person, with any number of roles.
 * Academic data lives in {@link Enrollment}.
 */
@Entity('users')
export class User {

  @PrimaryGeneratedColumn()
  id!: number;

  /** ID of the matching FMI Identity user. Null until the account is linked. */
  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true })
  identityId!: string | null;

  @Column('simple-array')
  roles!: UserType[];

  @Column({ type: 'varchar', length: 255 })
  firstName!: string;

  @Column({ type: 'varchar', length: 255 })
  lastName!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  title!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  position!: string | null;

  @Expose()
  get fullName(): string {
    return [this.title, this.lastName, this.firstName].filter(Boolean).join(' ');
  }

  @Column({ type: 'varchar', length: 255, unique: true })
  email!: string;

  @Expose({ groups: ['full'] })
  @Column({ type: 'enum', enum: [...APP_LANGUAGES], default: DEFAULT_LANGUAGE })
  language!: AppLocaleId;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true })
  passwordHash!: string | null;

  /** Whether a staff member has confirmed their account. Students confirm each enrollment instead. */
  @Expose({ groups: ['full'] })
  @Column({ default: false })
  validated!: boolean;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 32, nullable: true })
  parentInitial!: string | null;

  /** Not available in FMI Identity. */
  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 255, nullable: true })
  birthLastName!: string | null;

  // FMI Identity guarantees that CNPs are unique. They are only indexed here, so that
  // updates received out of order cannot fail because of a value that is about to change.
  @Expose({ groups: ['full'] })
  @Index()
  @Column({ type: 'varchar', length: 16, nullable: true })
  cnp!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 16, nullable: true })
  identityCardNumber!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 16, nullable: true })
  passportNumber!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 16, nullable: true })
  residencePermitNumber!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 255, nullable: true })
  personalEmail!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 255, nullable: true })
  fatherFirstName!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 255, nullable: true })
  motherFirstName!: string | null;

  /** YYYY-MM-DD */
  @Expose({ groups: ['full'] })
  @Column({ type: 'date', nullable: true })
  dateOfBirth!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'enum', enum: CivilStatus, nullable: true })
  civilStatus!: CivilStatus | null;

  /** ISO 3166-1 alpha-2 country code */
  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 128, nullable: true })
  citizenship!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 128, nullable: true })
  ethnicity!: string | null;

  @Expose({ groups: ['full'] })
  @Column(() => PlaceOfBirth, { prefix: 'placeOfBirth' })
  placeOfBirth!: PlaceOfBirth;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 32, nullable: true })
  landline!: string | null;

  @Expose({ groups: ['full'] })
  @Column({ type: 'varchar', length: 32, nullable: true })
  mobile!: string | null;

  @Expose({ groups: ['full'] })
  @Column(() => Address, { prefix: 'address' })
  address!: Address;

  @OneToOne(() => Profile, (profile) => profile.user, { cascade: ['insert', 'update', 'remove'], eager: true, nullable: true })
  profile!: Profile;

  @OneToMany(() => Enrollment, (enrollment) => enrollment.user)
  enrollments!: Enrollment[];

  /** Users are never deleted. Disabled users cannot sign in and are left out of listings. */
  @Expose({ groups: ['full'] })
  @Column({ type: 'datetime', precision: 6, nullable: true })
  disabledAt!: Date | null;

  @Expose({ groups: ['full'] })
  @CreateDateColumn()
  createdAt!: Date;

  @Expose({ groups: ['full'] })
  @UpdateDateColumn()
  updatedAt!: Date;

  // For teachers

  @OneToMany(() => Offer, (offer) => offer.teacher)
  offers!: Offer[];

  @OneToMany(() => Paper, (paper) => paper.teacher)
  papers!: Paper[];

  @OneToMany(() => CommitteeMember, member => member.teacher)
  committeeMemberships!: CommitteeMember[];

  @VirtualColumn({
    query: (alias) => teacherCounterQueries.offerCount(`${alias}.id`),
    select: false,
  })
  offerCount!: number;

  @VirtualColumn({
    query: (alias) => teacherCounterQueries.paperCount(`${alias}.id`),
    select: false,
  })
  paperCount!: number;

  @VirtualColumn({
    query: (alias) => teacherCounterQueries.submittedPaperCount(`${alias}.id`),
    select: false,
  })
  submittedPaperCount!: number;

  @VirtualColumn({
    query: (alias) => teacherCounterQueries.plagiarismReportCount(`${alias}.id`),
    select: false,
  })
  plagiarismReportCount!: number;

  @VirtualColumn({
    query: (alias) => teacherCounterQueries.missingPlagiarismReportCount(`${alias}.id`),
    select: false,
  })
  missingPlagiarismReportCount!: number;

  // Details of the current session, only set on the user that makes the request

  /** The role the user is currently acting as. Null if they have not entered an area. */
  type?: UserType | null;

  /** The enrollment the user is currently acting for, when acting as a student */
  enrollmentId?: number | null;

  _impersonatedBy?: number;
}

/** Equivalated papers do not need a report, because they are not presented again */
const NEW_PAPER_SQL = `(submission.equivalatedPart IS NULL OR submission.equivalatedPart <> 'paper')`;

/** Subqueries that count the records of a teacher in the active session, given an expression for their ID */
export const teacherCounterQueries = {
  offerCount: (teacherId: string) => `
    SELECT COUNT(offer.id)
    FROM offer
    WHERE offer.teacherId = ${teacherId} AND offer.sessionId = ${ACTIVE_SESSION_ID_SQL}
  `,
  paperCount: (teacherId: string) => `
    SELECT COUNT(paper.id)
    FROM paper
    INNER JOIN submission ON submission.id = paper.submissionId AND submission.sessionId = ${ACTIVE_SESSION_ID_SQL}
    WHERE paper.teacherId = ${teacherId} AND paper.deletedAt IS NULL
  `,
  submittedPaperCount: (teacherId: string) => `
    SELECT COUNT(paper.id)
    FROM paper
    INNER JOIN submission ON submission.id = paper.submissionId AND submission.sessionId = ${ACTIVE_SESSION_ID_SQL}
    WHERE paper.teacherId = ${teacherId} AND submission.isSubmitted = 1 AND paper.deletedAt IS NULL AND ${NEW_PAPER_SQL}
  `,
  plagiarismReportCount: (teacherId: string) => `
    SELECT COUNT(document.id)
    FROM document
    INNER JOIN paper ON paper.submissionId = document.submissionId AND paper.deletedAt IS NULL
    INNER JOIN submission ON submission.id = paper.submissionId AND submission.sessionId = ${ACTIVE_SESSION_ID_SQL}
    WHERE
      paper.teacherId = ${teacherId} AND
      submission.isSubmitted = 1 AND
      ${NEW_PAPER_SQL} AND
      document.name = 'plagiarism_report' AND
      document.deletedAt IS NULL
  `,
  missingPlagiarismReportCount: (teacherId: string) => `
    SELECT COUNT(paper.id)
    FROM paper
    INNER JOIN submission ON submission.id = paper.submissionId AND submission.sessionId = ${ACTIVE_SESSION_ID_SQL}
    LEFT JOIN document ON
      document.submissionId = paper.submissionId
      AND document.name = 'plagiarism_report'
      AND document.deletedAt IS NULL
    WHERE
      paper.teacherId = ${teacherId}
      AND submission.isSubmitted = 1
      AND ${NEW_PAPER_SQL}
      AND paper.deletedAt IS NULL
      AND document.id IS NULL
  `,
} as const;

export type TeacherCounter = keyof typeof teacherCounterQueries;

export const TEACHER_COUNTERS = Object.keys(teacherCounterQueries) as TeacherCounter[];
