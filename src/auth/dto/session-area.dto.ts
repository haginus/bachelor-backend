import { IsEnum, IsInt, IsOptional } from "class-validator";
import { UserType } from "../../lib/enums/user-type.enum";
import type { SessionArea } from "../../lib/interfaces/jwt-payload.interface";

export class SessionAreaDto implements SessionArea {

  @IsEnum(UserType)
  type!: UserType;

  @IsOptional()
  @IsInt()
  enrollmentId: number | null = null;

}
