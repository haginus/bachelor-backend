import { IsEnum, IsIn, IsOptional, IsString } from "class-validator";
import { PaginatedQueryDto } from "../../lib/dto/paginated-query.dto";
import { Bool } from "../../lib/decorators/bool.decorator";
import { IsIntId } from "../../lib/decorators/is-int-id.decorator";
import { IsYear } from "../../lib/decorators/is-year.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { TrimString } from "../../lib/transformers/trim-string.transformer";
import { TEACHER_COUNTERS, TeacherCounter } from "../entities/user.entity";

const USER_SORT_FIELDS = ['id', 'firstName', 'lastName', 'cnp', 'email'] as const;
const ENROLLMENT_SORT_FIELDS = ['groupName', 'promotionYear', 'domain'] as const;

export type UserSortField = typeof USER_SORT_FIELDS[number] | typeof ENROLLMENT_SORT_FIELDS[number] | TeacherCounter;

export class UserQueryDto extends PaginatedQueryDto {

  @IsOptional()
  @IsEnum(UserType)
  role?: UserType;

  @IsOptional()
  @IsIn([...USER_SORT_FIELDS, ...ENROLLMENT_SORT_FIELDS, ...TEACHER_COUNTERS])
  sortBy: UserSortField = 'id';

  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortDirection: 'asc' | 'desc' = 'asc';

  @IsOptional()
  @IsString()
  @TrimString()
  search?: string;

  @IsOptional()
  @IsString()
  @TrimString()
  lastName?: string;

  @IsOptional()
  @IsString()
  @TrimString()
  firstName?: string;

  @IsOptional()
  @IsString()
  @TrimString()
  email?: string;

  // Enrollment filters. Only matching users are returned, with their matching enrollments.

  @IsOptional()
  @IsIntId()
  domainId?: number;

  @IsOptional()
  @IsIntId()
  studyProgramId?: number;

  @IsOptional()
  @IsString()
  @TrimString()
  groupName?: string;

  @IsOptional()
  @IsYear()
  promotionYear?: number;

  /** Include the enrollments from which the students graduated */
  @IsOptional()
  @Bool()
  includeGraduates: boolean = false;

  // For teachers

  /** Include the teacher counters */
  @IsOptional()
  @Bool()
  detailed: boolean = false;

  @IsOptional()
  @Bool()
  onlyMissingPlagiarismReports: boolean = false;

}
