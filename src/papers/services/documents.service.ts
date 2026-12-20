import { BadRequestException, ForbiddenException, Injectable, NotFoundException, StreamableFile } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Document } from "../entities/document.entity";
import { Repository, DataSource, In, EntityManager } from "typeorm";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { getMissingUserDetails } from "../../users/user-details";
import { UploadDocumentDto } from "../dto/upload-document.dto";
import { UserType } from "../../lib/enums/user-type.enum";
import { Paper } from "../entities/paper.entity";
import { Submission } from "../../grading/entities/submission.entity";
import { CommitteeMember } from "../../grading/entities/committee-member.entity";
import { DocumentCategory } from "../../lib/enums/document-category.enum";
import { DocumentType } from "../../lib/enums/document-type.enum";
import { DocumentUploadPerspective } from "../../lib/enums/document-upload-perspective.enum";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { CreateDocumentDto } from "../dto/create-document.dto";
import { getDocumentStoragePath, indexArray } from "../../lib/utils";
import { mimeTypeExtensions } from "../../lib/mimes";
import { writeFile, readFile, stat } from "fs/promises";
import { DocumentGenerationService } from "../../document-generation/services/document-generation.service";
import { isEqual } from "lodash";
import { SignDocumentDto } from "../dto/sign-document.dto";
import { createReadStream } from "fs";
import { DocumentReuploadRequest } from "../entities/document-reupload-request.entity";
import { LoggerService } from "../../common/services/logger.service";
import { LogName } from "../../lib/enums/log-name.enum";
import { translate } from '../../i18n/translate';

@Injectable()
export class DocumentsService {
  
  constructor(
    @InjectRepository(Document) private readonly documentsRepository: Repository<Document>,
    private readonly sessionSettingsService: SessionSettingsService,
    private readonly dataSource: DataSource,
    private readonly documentGenerationService: DocumentGenerationService,
    private readonly loggerService: LoggerService,
  ) {}

  async findOne(id: number, user?: RequestUser): Promise<Document> {
    const document = await this.documentsRepository.findOne({
      where: { id, submission: { sessionId: await this.sessionSettingsService.getSessionId() } },
      withDeleted: true,
    });
    if (!document) {
      throw new NotFoundException();
    }
    if(document.deletedAt && user && user.type !== UserType.Admin && user.type !== UserType.Secretary) {
      throw new NotFoundException();
    }
    await this.checkDocumentReadAccess(document, user);
    return document;
  }

  async getDocumentContentStream(id: number, user?: RequestUser): Promise<StreamableFile> {
    const document = await this.findOne(id, user);
    const fileExtension = mimeTypeExtensions[document.mimeType];
    const storagePath = this._getStoragePath(`${document.id}.${fileExtension}`);
    const statResult = await stat(storagePath);
    return new StreamableFile(createReadStream(storagePath), { length: statResult.size, type: document.mimeType });
  }

  async exists(submissionId: number, name: string, type?: DocumentType): Promise<boolean> {
    return this.documentsRepository.existsBy({ submissionId, name, type });
  }

  async findUploadHistory(submissionId: number, name: string, user?: RequestUser): Promise<Document[]> {
    const documents = await this.documentsRepository.find({
      where: { submissionId, name, submission: { sessionId: await this.sessionSettingsService.getSessionId() } },
      order: { createdAt: 'DESC' },
      relations: { uploadedBy: true },
      withDeleted: true,
    });
    for(const document of documents) {
      await this.checkDocumentReadAccess(document, user);
    }
    return documents;
  }

  async upload({ name, type, submissionId, file }: UploadDocumentDto, user: RequestUser) {
    if(type !== DocumentType.Copy) {
      throw new BadRequestException(translate('errors.documents.onlyCopiesAllowed'));
    }
    if(!file) {
      throw new BadRequestException(translate('errors.documents.fileRequired'));
    }
    const { requiredDocument, paper } = await this.checkDocumentWriteAccess({ name, type, submissionId }, user);
    const mimeTypes = requiredDocument.acceptedMimeTypes.split(',');
    if(!mimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(translate('errors.documents.invalidMimeType', { mimeTypes: mimeTypes.join(', ') }));
    }
    return this.create(
      {
        name,
        type,
        mimeType: file.mimetype,
        submissionId,
        category: requiredDocument.category,
        uploadedById: user.id,
        meta: {},
      },
      file.buffer,
      paper.id,
      user,
      user.type === UserType.Admin || user.type === UserType.Secretary,
    );
  }

  async sign({ name, submissionId }: SignDocumentDto, user?: RequestUser) {
    const { requiredDocument, paper } = await this.checkDocumentWriteAccess({ name, type: 'signed', submissionId }, user);
    const generationProps = await this.documentGenerationService.getStudentDocumentGenerationProps(paper.id, paper.enrollment.userId);
    const documentContent = await this.documentGenerationService.generatePaperDocument(name, generationProps);
    return this.create(
      {
        name,
        type: DocumentType.Signed,
        mimeType: 'application/pdf',
        submissionId,
        category: requiredDocument.category,
        uploadedById: user ? user.id : null,
        meta: {},
      },
      documentContent,
      paper.id,
      user,
      user?.type === UserType.Admin || user?.type === UserType.Secretary,
    );
  }

  async generatePaperDocuments(paperId: number): Promise<Document[]> {
    const generationProps = await this.documentGenerationService.getStudentDocumentGenerationProps(paperId);
    if(!generationProps.paper || getMissingUserDetails(generationProps.enrollment.user).length > 0) {
      // We don't have enough data to generate documents
      return [];
    }
    const { submissionId, submission } = generationProps.paper;
    const requiredDocuments = submission.requiredDocuments.filter(doc => doc.types[DocumentType.Generated]);
    const existingDocuments = await this.documentsRepository.find({
      where: {
        submissionId,
        name: In(requiredDocuments.map(doc => doc.name)),
        type: DocumentType.Generated,
      },
    });
    const existingDocumentsByName = indexArray(existingDocuments, document => document.name);
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const generatedDocuments: Document[] = [];
      for(const requiredDocument of requiredDocuments) {
        const generationMetadata = requiredDocument.getGenerationMetadata?.(generationProps);
        const existingGenerationMetadata = existingDocumentsByName[requiredDocument.name]?.meta?.['generationMetadata'];
        if(generationMetadata && existingGenerationMetadata && isEqual(generationMetadata, existingGenerationMetadata)) {
          continue;
        }
        const documentsToRemove = await queryRunner.manager.find(Document, {
          where: {
            submissionId,
            name: requiredDocument.name,
          },
        });
        for(const document of documentsToRemove) {
          await queryRunner.manager.softRemove(document);
          await this.loggerService.log({ name: LogName.DocumentDeleted, documentId: document.id, submissionId, paperId }, { manager: queryRunner.manager });
        }
        const fileContent = await this.documentGenerationService.generatePaperDocument(requiredDocument.name, generationProps);
        const newDocument = this.documentsRepository.create({
          name: requiredDocument.name,
          category: requiredDocument.category,
          type: DocumentType.Generated,
          submissionId,
          mimeType: 'application/pdf',
          uploadedById: null,
          meta: {
            generationMetadata,
          },
        });
        await queryRunner.manager.save(newDocument);
        await this.loggerService.log({ name: LogName.DocumentCreated, documentId: newDocument.id, submissionId, paperId }, { manager: queryRunner.manager });
        const storagePath = this._getStoragePath(`${newDocument.id}.pdf`);
        await writeFile(storagePath, fileContent);
        generatedDocuments.push(newDocument);
      }
      await queryRunner.commitTransaction();
      return generatedDocuments;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  private async create(dto: CreateDocumentDto, fileContent: Buffer, paperId: number, user?: RequestUser, isReupload: boolean = false): Promise<Document> {
    const { submissionId } = dto;
    const document = this.documentsRepository.create(dto);
    const fileExtension = mimeTypeExtensions[dto.mimeType];
    await this.dataSource.transaction(async manager => {
      if(isReupload) {
        const documentsToRemove = await manager.find(Document, { 
          where: { submissionId, name: dto.name, type: dto.type } 
        });
        for(const document of documentsToRemove) {
          await manager.softRemove(document);
          await this.loggerService.log({ name: LogName.DocumentDeleted, documentId: document.id, submissionId, paperId }, { user, manager });
        }
      }
      await manager.save(document);
      await this.loggerService.log({ name: LogName.DocumentCreated, documentId: document.id, submissionId, paperId }, { user, manager });
      const storagePath = this._getStoragePath(`${document.id}.${fileExtension}`);
      await writeFile(storagePath, fileContent);
    });
    return document;
  }

  /** Removes what was uploaded or generated for a paper that the student gives up. The other documents are still needed. */
  async removePaperDocuments(paper: Paper, manager: EntityManager, user?: RequestUser, { keepSignUpForm = false } = {}): Promise<void> {
    const { id: paperId, submissionId } = paper;
    // The sign up form contains the title and the teacher
    const documentNames = new Set([...(keepSignUpForm ? [] : ['sign_up_form']), ...paper.submission.requiredDocuments
      .filter(({ category }) => category === DocumentCategory.PaperFiles)
      .map(({ name }) => name)]);
    const documents = await manager.findBy(Document, [
      { submissionId, category: DocumentCategory.PaperFiles },
      { submissionId, name: In([...documentNames]) },
    ]);
    for(const { id } of documents) {
      await manager.softDelete(Document, id);
      await this.loggerService.log({ name: LogName.DocumentDeleted, documentId: id, submissionId, paperId }, { user, manager });
    }
    const requests = await manager.findBy(DocumentReuploadRequest, { submissionId, documentName: In([...documentNames]) });
    for(const { id } of requests) {
      await manager.softDelete(DocumentReuploadRequest, id);
      await this.loggerService.log({ name: LogName.DocumentReuploadRequestDeleted, documentReuploadRequestId: id, submissionId, paperId }, { user, manager });
    }
  }

  async updateDocumentContent(document: Document, paperId: number, newContent: Buffer, manager?: EntityManager): Promise<Document> {
    const fileExtension = mimeTypeExtensions[document.mimeType];
    const storagePath = this._getStoragePath(`${document.id}.${fileExtension}`);
    manager = manager || this.dataSource.manager;
    await writeFile(storagePath, newContent);
    await this.loggerService.log({ name: LogName.DocumentContentUpdated, documentId: document.id, submissionId: document.submissionId, paperId }, { manager });
    return document;
  }

  private async _userIsInCommittee(committeeId: number, userId: number): Promise<boolean> {
    const count = await this.dataSource.createQueryBuilder()
      .select()
      .from(CommitteeMember, 'committeeMember')
      .where('committeeMember.committeeId = :committeeId', { committeeId })
      .andWhere('committeeMember.teacherId = :teacherId', { teacherId: userId })
      .getCount();
    return count > 0;
  }

  private async _studentCanUpload(category: DocumentCategory): Promise<boolean> {
    const sessionSettings = await this.sessionSettingsService.getSettings();
    if(!sessionSettings) {
      return false;
    }
    if(category === DocumentCategory.PaperFiles) {
      return sessionSettings.canUploadPaperFiles();
    } else if(category === DocumentCategory.SecretaryFiles) {
      return sessionSettings.canUploadSecretaryFiles();
    } else {
      return false;
    }
  }

  private async _hasReuploadRequest(submissionId: number, documentName: string): Promise<boolean> {
    const requests = await this.dataSource.getRepository(DocumentReuploadRequest).find({
      where: { submissionId, documentName },
    });
    return requests.some(request => request.isActive());
  }

  private async checkDocumentReadAccess(document: { submissionId: number; category: DocumentCategory; uploadedById?: number | null; }, user?: RequestUser) {
    if(!user || user.type === UserType.Admin || user.type === UserType.Secretary || document.uploadedById === user.id) {
      return;
    }
    const submission = await this.findSubmission(document.submissionId);
    if(user.type === UserType.Student) {
      if(submission.enrollmentId !== user.enrollmentId) {
        throw new ForbiddenException();
      }
    } else if(user.type === UserType.Teacher) {
      const { paper } = submission;
      if(document.category !== DocumentCategory.PaperFiles || !paper) {
        throw new ForbiddenException();
      }
      if(paper.teacherId !== user.id) {
        // As a last resort, check if the teacher is in committee
        if(!await this._userIsInCommittee(paper.committeeId, user.id)) {
          throw new ForbiddenException();
        }
      }
    }
  }

  private async findSubmission(id: number): Promise<Submission> {
    const submission = await this.dataSource.getRepository(Submission).findOne({
      where: { id, sessionId: await this.sessionSettingsService.getSessionId() },
      relations: { paper: true, enrollment: true },
    });
    if(!submission) {
      throw new NotFoundException();
    }
    return submission;
  }

  private async checkDocumentWriteAccess({ name, type, submissionId, isDelete = false }: { name: string; type: DocumentType; submissionId: number; isDelete?: boolean }, user?: RequestUser) {
    if(type == DocumentType.Generated) {
      throw new BadRequestException(translate('errors.documents.generatedDocumentReadOnly'));
    }
    const { paper, ...submission } = await this.findSubmission(submissionId);
    if(!paper) {
      throw new NotFoundException(translate('errors.papers.notFound'));
    }
    paper.enrollment = submission.enrollment;
    if(submission.isValid === false) {
      throw new BadRequestException(translate('errors.documents.invalidPaper'));
    }
    const requiredDocument = submission.requiredDocuments.find(doc => doc.name === name);
    if(!requiredDocument) {
      throw new BadRequestException(translate('errors.documents.invalidDocument'));
    }
    if(!requiredDocument.types[type]) {
      throw new BadRequestException(translate('errors.documents.invalidDocumentType'));
    }
    if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary) {
      switch(requiredDocument.uploadBy) {
        case DocumentUploadPerspective.Student:
          if(user.type !== UserType.Student || paper.enrollmentId !== user.enrollmentId) {
            throw new ForbiddenException();
          }
          if(!await this._studentCanUpload(requiredDocument.category) && !await this._hasReuploadRequest(submissionId, name)) {
            throw new BadRequestException(translate('errors.documents.outsideModificationPeriod'));
          }
          break;
        case DocumentUploadPerspective.Teacher:
          if(user.type !== UserType.Teacher || paper.teacherId !== user.id) {
            throw new ForbiddenException();
          }
          break;
        case DocumentUploadPerspective.Committee:
          if(user.type !== UserType.Teacher || !await this._userIsInCommittee(paper.committeeId, user.id)) {
            throw new ForbiddenException();
          }
          break;
        default:
          throw new ForbiddenException();
      }
      if(!isDelete) {
        const existingDocuments = await this.documentsRepository.find({
          where: { submissionId, name },
        });
        if(type === DocumentType.Signed) {
          const generatedDocument = existingDocuments.find(doc => doc.type === DocumentType.Generated);
          if(!generatedDocument) {
            throw new BadRequestException(translate('errors.documents.generatedDocumentNotFound'));
          }
          if(existingDocuments.some(doc => doc.type === DocumentType.Signed)) {
            throw new BadRequestException(translate('errors.documents.alreadySigned'));
          }
        } else if(type === DocumentType.Copy) {
          if(existingDocuments.some(doc => doc.type === DocumentType.Copy)) {
            throw new BadRequestException(translate('errors.documents.alreadyUploaded'));
          }
        }
      }
    }
    // If the paper is validated, the only allowed perspectives are 'teacher' (while grading hasn't started yet) and 'committee'
    if(
      submission.isValid && 
      (
        (requiredDocument.uploadBy !== DocumentUploadPerspective.Teacher && requiredDocument.uploadBy !== DocumentUploadPerspective.Committee) ||
        (requiredDocument.uploadBy === DocumentUploadPerspective.Teacher && (await this.sessionSettingsService.getSettings()).allowPaperGrading && user?.type !== UserType.Admin && user?.type !== UserType.Secretary)
      )
    ) {
      throw new BadRequestException(translate('errors.documents.uploadPeriodExpired'));
    }
    return { requiredDocument, paper };
  }

  async delete(id: number, user: RequestUser): Promise<void> {
    const document = await this.findOne(id, user);
    const { paper } = await this.checkDocumentWriteAccess({ ...document, isDelete: true }, user);
    await this.dataSource.transaction(async manager => {
      await manager.softRemove(document);
      await this.loggerService.log({ name: LogName.DocumentDeleted, documentId: document.id, submissionId: document.submissionId, paperId: paper.id }, { user, manager });
    });
  }

  private _getStoragePath(fileName: string): string {
    return getDocumentStoragePath(fileName);
  }
}