import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsNumberString, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from "class-validator";
import { FundingForm } from "../../lib/enums/funding-form.enum";
import { IsYear } from "../../lib/decorators/is-year.decorator";
import { TrimString } from "../../lib/transformers/trim-string.transformer";

export class EnrollmentDto {

  @IsInt()
  @IsNotEmpty()
  studyProgramId!: number;

  @IsNumberString()
  @IsNotEmpty()
  @TrimString()
  groupName!: string;

  @IsYear()
  promotionYear!: number;

  @IsString()
  @IsNotEmpty()
  @TrimString()
  @MaxLength(64)
  enrollmentNumber!: string;

  @IsYear()
  enrollmentYear!: number;

  @IsEnum(FundingForm)
  @IsNotEmpty()
  fundingForm!: FundingForm;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  @ValidateIf((_, v) => v !== null)
  generalAverage?: number | null;

}
