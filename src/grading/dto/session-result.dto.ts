import { Expose, Type } from "class-transformer";
import { ExamPart } from "../../lib/enums/exam-part.enum";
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

  /** The part whose grade is from a previous session */
  @Expose()
  equivalatedPart!: ExamPart | null;

  @Expose()
  @Type(() => SessionResultPaperDto)
  paper!: SessionResultPaperDto | null;
}
