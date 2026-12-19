import { applyDecorators } from "@nestjs/common";
import { Type } from "class-transformer";
import { IsInt, Max, Min } from "class-validator";

/** A four-digit year. Numeric strings are converted. */
export function IsYear() {
  return applyDecorators(
    Type(() => Number),
    IsInt(),
    Min(1000),
    Max(9999),
  );
}
