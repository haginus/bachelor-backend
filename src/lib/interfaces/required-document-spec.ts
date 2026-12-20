import { Paper } from "../../papers/entities/paper.entity";
import { DocumentCategory } from "../enums/document-category.enum";
import { DocumentUploadPerspective } from "../enums/document-upload-perspective.enum";
import { ExamSession } from "../../common/entities/exam-session.entity";
import { TranslatableString } from "../../i18n/types";

export type RequiredDocumentTypes = { generated: true; signed?: boolean } | { copy: true };

export interface RequiredDocumentSpec {
  name: string;
  title: TranslatableString;
  category: DocumentCategory;
  types: RequiredDocumentTypes;
  acceptedMimeTypes: string;
  uploadBy: DocumentUploadPerspective;
  uploadInstructions?: TranslatableString;
  onlyFor?: (props: { paper: Paper; sessionSettings: ExamSession; }) => boolean;
  getGenerationMetadata?: (generationProps: any) => Record<string, any>;
}
