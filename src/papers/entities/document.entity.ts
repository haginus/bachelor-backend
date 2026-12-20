import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Submission } from "../../grading/entities/submission.entity";
import { User } from "../../users/entities/user.entity";
import { DocumentType } from "../../lib/enums/document-type.enum";
import { DocumentCategory } from "../../lib/enums/document-category.enum";
import { Exclude } from "class-transformer";

@Entity()
export class Document {

  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  @Column('varchar')
  category!: DocumentCategory;

  @Column({ type: 'enum', enum: DocumentType })
  type!: DocumentType;

  @Column()
  mimeType!: string;

  @Exclude()
  @Column('simple-json')
  meta!: Record<string, any>;

  @Column('int', { nullable: true })
  uploadedById!: number | null;

  @Column('int')
  submissionId!: number;

  @ManyToOne(() => Submission, (submission) => submission.documents, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submissionId' })
  submission!: Submission;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'uploadedById' })
  uploadedBy!: User | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;

}