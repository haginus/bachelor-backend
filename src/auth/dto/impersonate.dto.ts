import { IsEnum, IsInt, IsOptional } from "class-validator";
import { UserType } from "../../lib/enums/user-type.enum";

/** The area to enter. If it is missing, the rules for signing in apply. */
export class ImpersonateDto {

  @IsOptional()
  @IsEnum(UserType)
  type?: UserType;

  @IsOptional()
  @IsInt()
  enrollmentId?: number | null;

}
