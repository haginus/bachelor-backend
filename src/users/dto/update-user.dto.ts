import { ArrayUnique, IsArray, IsIn, IsOptional } from "class-validator";
import { STAFF_ROLES, StaffRole } from "../../lib/enums/user-type.enum";
import { UserDto } from "./user.dto";

export class UpdateUserDto extends UserDto {

  /** Staff roles, managed by administrators. The student role depends on the enrollments. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(STAFF_ROLES, { each: true })
  roles?: StaffRole[];

}
