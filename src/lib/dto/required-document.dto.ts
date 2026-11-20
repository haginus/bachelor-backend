import { Expose } from "class-transformer";
import { DocumentCategory } from "../enums/document-category.enum";
import { DocumentUploadPerspective } from "../enums/document-upload-perspective.enum";
import type { RequiredDocumentTypes } from "../interfaces/required-document-spec";
import { mimeTypeExtensions } from "../mimes";
import { requiredDocumentSpecs } from "../required-document-specs";
import type { TranslatableString } from "../../i18n/types";

export class RequiredDocumentDto {
  @Expose()
  name!: string;

  @Expose()
  title!: TranslatableString;

  @Expose()
  category!: DocumentCategory;

  @Expose()
  types!: RequiredDocumentTypes;

  @Expose()
  acceptedMimeTypes!: string;

  @Expose()
  get acceptedExtensions(): string[] {
    return this.acceptedMimeTypes.split(',').map(mimeType => mimeTypeExtensions[mimeType]).filter(ext => !!ext);
  }

  @Expose()
  uploadBy!: DocumentUploadPerspective;

  @Expose()
  uploadInstructions?: TranslatableString;

  getGenerationMetadata(generationProps?: Record<string, any>): Record<string, any> | undefined {
    return requiredDocumentSpecs.find(spec => spec.name === this.name)?.getGenerationMetadata?.(generationProps);
  }
}
