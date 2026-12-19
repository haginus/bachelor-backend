import { Type } from "class-transformer";
import { IsOptional, ValidateNested } from "class-validator";
import { EnrollmentDto } from "./enrollment.dto";
import { UpdateUserDto } from "./update-user.dto";

/** A new user needs at least one staff role or an enrollment. */
export class CreateUserDto extends UpdateUserDto {

  @IsOptional()
  @ValidateNested()
  @Type(() => EnrollmentDto)
  enrollment?: EnrollmentDto;

}
