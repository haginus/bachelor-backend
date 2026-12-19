import { Topic } from "../../common/entities/topic.entity";
import { PaperType } from "../../lib/enums/paper-type.enum";
import { User } from "../../users/entities/user.entity";
import { Enrollment } from "../../users/entities/enrollment.entity";
import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne, OneToMany, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Document } from "./document.entity";
import { RequiredDocumentDto } from "../../lib/dto/required-document.dto";
import { Expose, plainToInstance } from "class-transformer";
import { PaperGrade } from "../../grading/entities/paper-grade.entity";
import { Committee } from "../../grading/entities/committee.entity";
import { groupBy } from "../../lib/utils";
import { DocumentReuploadRequest } from "./document-reupload-request.entity";
import { truncateNumber } from "../../document-generation/utils";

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

  @Column({ type: 'boolean', nullable: true })
  isValid!: boolean | null;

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

  // This is actually a OneToOne relation, but because of soft delete, we need to allow multiple papers to be linked to the same enrollment
  @ManyToOne(() => Enrollment, (enrollment) => enrollment.paper, { onDelete: 'CASCADE', orphanedRowAction: 'soft-delete' })
  @JoinColumn({ name: 'enrollmentId' })
  enrollment!: Enrollment;

  @ManyToOne(() => User, (teacher) => teacher.papers, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'teacherId' })
  teacher!: User;

  @ManyToOne(() => Committee, committee => committee.papers, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'committeeId' })
  committee!: Committee | null;

  @OneToMany(() => Document, (document) => document.paper)
  documents!: Document[];

  @OneToMany(() => DocumentReuploadRequest, documentReuploadRequest => documentReuploadRequest.paper)
  documentReuploadRequests!: DocumentReuploadRequest[];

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

  @Column({ 
    type: 'simple-json', 
    transformer: {
      to: (value: RequiredDocumentDto[]) => value,
      from: (value: any) => plainToInstance(RequiredDocumentDto, value, { excludeExtraneousValues: true }),
    },
  })
  requiredDocuments!: RequiredDocumentDto[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;

  getMissingRequiredDocuments(): RequiredDocumentDto[] {
    const documentsByName = groupBy(this.documents, document => document.name);
    const requiredDocuments = this.requiredDocuments.map(requiredDocument => {
      const documents = documentsByName[requiredDocument.name] || [];
      const actualTypes = Object.fromEntries(Object.keys(requiredDocument.types).map(type => (
        [type, documents.some(doc => doc.type == type)]
      )));
      return {
        ...requiredDocument,
        actualTypes,
      };
    });
    return requiredDocuments
      .filter(requiredDocument => {
        return !Object.keys(requiredDocument.types).every(key => requiredDocument.actualTypes[key] == true);
      })
      .map(requiredDocument => plainToInstance(RequiredDocumentDto, requiredDocument, { excludeExtraneousValues: true }));
  }
}