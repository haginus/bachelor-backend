import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Max, Min, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { Bool } from "../../lib/decorators/bool.decorator";
import { IsIntId } from "../../lib/decorators/is-int-id.decorator";
import { QueryArray } from "../../lib/decorators/query-array.decorator";
import { PaginatedQueryDto } from "../../lib/dto/paginated-query.dto";
import { TrimString } from "../../lib/transformers/trim-string.transformer";
import { Submission } from "../entities/submission.entity";
import { SessionResultDto } from "./session-result.dto";

/** Where the registration of a student stands. Rejected registrations have to be submitted again. */
export const SubmissionStatus = {
  NotSubmitted: 'not_submitted',
  Pending: 'pending',
  Valid: 'valid',
  Invalid: 'invalid',
} as const;

export type SubmissionStatus = typeof SubmissionStatus[keyof typeof SubmissionStatus];

/** Whether the student passed the final examination. It is pending until every part is graded. */
export const ExamStatus = {
  Pending: 'pending',
  Promoted: 'promoted',
  Failed: 'failed',
} as const;

export type ExamStatus = typeof ExamStatus[keyof typeof ExamStatus];

export class SubmissionOverviewFiltersDto {

  /** By default, the registrations that were submitted, including the rejected ones */
  @IsOptional()
  @IsEnum(SubmissionStatus)
  status?: SubmissionStatus;

  @IsOptional()
  @IsEnum(ExamStatus)
  examStatus?: ExamStatus;

  /** Whether the paper is assigned to a committee */
  @Bool({ optional: true })
  assigned?: boolean;

  @IsIntId({ optional: true })
  domainId?: number;

  @IsIntId({ optional: true })
  studyProgramId?: number;

  /** Name of the student or title of the paper */
  @IsOptional()
  @IsString()
  @TrimString()
  search?: string;
}

export class SubmissionOverviewQueryDto extends SubmissionOverviewFiltersDto implements PaginatedQueryDto {

  @IsNumber()
  @Min(1)
  @Type(() => Number)
  limit: number = 20;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  offset?: number;

  @IsOptional()
  @IsEnum(['id', 'student', 'writtenExamGrade', 'paperGrade', 'average'])
  sortBy: 'id' | 'student' | 'writtenExamGrade' | 'paperGrade' | 'average' = 'id';

  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortDirection: 'asc' | 'desc' = 'asc';
}

export class SubmissionDocumentsArchiveQueryDto {

  @IsOptional()
  @Type(() => SubmissionOverviewFiltersDto)
  @ValidateNested()
  filters?: SubmissionOverviewFiltersDto;

  @QueryArray({ optional: true })
  @IsString({ each: true })
  documentNames?: string[];

  @IsOptional()
  @IsEnum(['paper', 'document_name'])
  groupStrategy?: 'paper' | 'document_name';
}

export class ValidateSubmissionDto {

  @IsBoolean()
  isValid!: boolean;

  @IsOptional()
  @IsBoolean()
  ignoreRequiredDocuments?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(10)
  generalAverage?: number;
}

/** The grades of a student so far. In a closed session, they are the ones saved when it was closed. */
export interface ExamProgress {
  hasWrittenExam: boolean;
  /** Null if the student was absent or if they are not graded yet */
  writtenExamGrade: number | null;
  isAbsentFromWrittenExam: boolean;
  paperGrade: number | null;
  isAbsentFromPresentation: boolean;
  average: number | null;
  status: ExamStatus;
}

export type SubmissionOverview = Submission & {
  status: SubmissionStatus;
  exam: ExamProgress;
  /** Whether the student still has to upload something */
  hasMissingDocuments: boolean;
};

export type SubmissionDetails = SubmissionOverview & {
  writtenExamDate: Date | null;
  /** The session in which the equivalated part was passed */
  equivalatedFrom: string | null;
  /** Results from other sessions, starting with the latest one */
  otherResults: SessionResultDto[];
};
