import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, OneToOne, PrimaryGeneratedColumn } from "typeorm";
import { Enrollment } from "../../users/entities/enrollment.entity";
import { ExamSession } from "../../common/entities/exam-session.entity";
import { Paper } from "../../papers/entities/paper.entity";
import { Document } from "../../papers/entities/document.entity";
import { DocumentReuploadRequest } from "../../papers/entities/document-reupload-request.entity";
import { RequiredDocumentDto } from "../../lib/dto/required-document.dto";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { gradeColumn } from "../../lib/grade-column";
import { groupBy } from "../../lib/utils";
import { WrittenExamGrade } from "./written-exam-grade.entity";
import { SubmissionResult } from "./submission-result.entity";
import { Expose, plainToInstance } from "class-transformer";

/**
 * A student's registration for a session. It is created with their first paper in that session and
 * is kept if they change it. There is at most one for an enrollment in a session.
 */
@Entity()
export class Submission {
  
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  isSubmitted!: boolean;

  @Column({ nullable: true })
  submittedAt!: Date;

  /** Whether the registration was accepted. Null until it is checked. */
  @Column({ type: 'boolean', nullable: true })
  isValid!: boolean | null;

  @Column('int')
  @Index()
  enrollmentId!: number;

  @ManyToOne(() => Enrollment, (enrollment) => enrollment.submissions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrollmentId' })
  enrollment!: Enrollment;

  @Column('int')
  @Index()
  sessionId!: number;

  @ManyToOne(() => ExamSession)
  @JoinColumn({ name: 'sessionId' })
  session!: ExamSession;

  /** Missing if the student has no paper at the moment */
  @OneToOne(() => Paper, (paper) => paper.submission)
  paper!: Paper | null;

  @OneToMany(() => Document, (document) => document.submission)
  documents!: Document[];

  @OneToMany(() => DocumentReuploadRequest, (request) => request.submission)
  documentReuploadRequests!: DocumentReuploadRequest[];

  @Column({ 
    type: 'simple-json', 
    transformer: {
      to: (value: RequiredDocumentDto[]) => value,
      from: (value: any) => plainToInstance(RequiredDocumentDto, value, { excludeExtraneousValues: true }),
    },
  })
  requiredDocuments!: RequiredDocumentDto[];

  @Expose({ groups: ['writtenExamGradesPublic', 'logs'] })
  @OneToOne(() => WrittenExamGrade, grade => grade.submission)
  writtenExamGrade!: WrittenExamGrade;

  /** The part whose grade is from a previous session, after the request of the student was approved */
  @Column({ type: 'enum', enum: ExamPart, nullable: true })
  equivalatedPart!: ExamPart | null;

  @Column(gradeColumn)
  equivalatedGrade!: number | null;

  /** Saved when the session is closed */
  @OneToOne(() => SubmissionResult, result => result.submission)
  result!: SubmissionResult | null;

  @CreateDateColumn()
  createdAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date | null;

  getMissingRequiredDocuments(): RequiredDocumentDto[] {
    const documentsByName = groupBy(this.documents, document => document.name);
    return this.requiredDocuments.filter(({ name, types }) => {
      const documents = documentsByName[name] || [];
      return !Object.keys(types).every(type => documents.some(document => document.type === type));
    });
  }

}
