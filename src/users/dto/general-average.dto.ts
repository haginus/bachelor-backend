import { IsNumber, Max, Min, ValidateIf } from "class-validator";

export class GeneralAverageDto {

  /** Null removes it */
  @ValidateIf((_, v) => v !== null)
  @IsNumber()
  @Min(1)
  @Max(10)
  generalAverage!: number | null;

}
