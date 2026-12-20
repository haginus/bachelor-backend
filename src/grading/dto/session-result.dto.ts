import { Expose, Type } from "class-transformer";
import { PaperType } from "../../lib/enums/paper-type.enum";

class SessionResultPaperDto {

  @Expose()
  title!: string;

  @Expose()
  type!: PaperType;

  @Expose()
  teacherName!: string | null;
}

/** The result of a student in a closed session */
export class SessionResultDto {

  @Expose()
  submissionId!: number;

  @Expose()
  sessionName!: string;

  @Expose()
  closedAt!: Date;

  @Expose()
  hasWrittenExam!: boolean;

  @Expose()
  writtenExamGrade!: number | null;

  @Expose()
  paperGrade!: number | null;

  @Expose()
  average!: number | null;

  @Expose()
  isPromoted!: boolean;

  @Expose()
  @Type(() => SessionResultPaperDto)
  paper!: SessionResultPaperDto | null;
}
