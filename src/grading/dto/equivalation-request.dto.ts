import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { IsIntId } from "../../lib/decorators/is-int-id.decorator";
import { PaginatedQueryDto } from "../../lib/dto/paginated-query.dto";
import { EquivalationStatus } from "../../lib/enums/equivalation-status.enum";
import { ExamPart } from "../../lib/enums/exam-part.enum";
import { TrimString } from "../../lib/transformers/trim-string.transformer";
import { PART_PASS_GRADE } from "../exam-result";

export class EquivalationRequestQueryDto extends PaginatedQueryDto {

  @IsOptional()
  @IsEnum(['id', 'student', 'grade'])
  sortBy: 'id' | 'student' | 'grade' = 'id';

  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortDirection: 'asc' | 'desc' = 'desc';

  @IsOptional()
  @IsEnum(EquivalationStatus)
  status?: EquivalationStatus;

  @IsOptional()
  @IsEnum(ExamPart)
  part?: ExamPart;

  /** Name of the student */
  @IsOptional()
  @IsString()
  @TrimString()
  search?: string;
}

export class CreateEquivalationRequestDto {

  @IsEnum(ExamPart)
  part!: ExamPart;

  /** The registration from the session in which the part was passed */
  @IsIntId()
  sourceSubmissionId!: number;
}

/** For grades from sessions that are not in the platform */
export class AddEquivalationDto {

  @IsIntId()
  enrollmentId!: number;

  @IsEnum(ExamPart)
  part!: ExamPart;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(PART_PASS_GRADE)
  @Max(10)
  grade!: number;

  @IsString()
  @TrimString()
  @IsNotEmpty()
  @MaxLength(255)
  sourceSessionName!: string;
}

export class RejectEquivalationRequestDto {

  @IsOptional()
  @IsString()
  @TrimString()
  @MaxLength(1024)
  comment?: string;
}
