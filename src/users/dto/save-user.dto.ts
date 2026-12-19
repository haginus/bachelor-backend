import { Type } from "class-transformer";
import { ArrayUnique, IsArray, IsEnum, IsInt, IsOptional, ValidateNested } from "class-validator";
import { UserType } from "../../lib/enums/user-type.enum";
import { EnrollmentDto } from "./enrollment.dto";
import { UserDto } from "./user.dto";

export class UserEnrollmentDto extends EnrollmentDto {

  /** Missing for new enrollments */
  @IsOptional()
  @IsInt()
  id?: number;

}

/** Creates or updates a user, along with their roles and enrollments. */
export class SaveUserDto extends UserDto {

  /** Every role. Only administrators manage staff roles. If missing, the roles do not change; new users become students. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(UserType, { each: true })
  roles?: UserType[];

  /** Every enrollment: the ones left out are removed. If the list itself is missing, the enrollments do not change. */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserEnrollmentDto)
  enrollments?: UserEnrollmentDto[];

}
