import { applyDecorators } from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsOptional, IsString, MaxLength } from "class-validator";

/** Text that can be missing. It is trimmed, and blank values become null. */
export function OptionalText(maxLength: number) {
  return applyDecorators(
    Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value),
    IsOptional(),
    IsString(),
    MaxLength(maxLength),
  );
}
