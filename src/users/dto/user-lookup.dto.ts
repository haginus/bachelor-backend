import { IsIn, IsInt, IsOptional, IsString } from "class-validator";
import { PaginatedQueryDto } from "../../lib/dto/paginated-query.dto";
import { QueryArray } from "../../lib/decorators/query-array.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { TrimString } from "../../lib/transformers/trim-string.transformer";
import type { User } from "../entities/user.entity";

export class UserLookupQueryDto extends PaginatedQueryDto {

  @IsIn([UserType.Teacher])
  role!: typeof UserType.Teacher;

  @IsOptional()
  @IsString()
  @TrimString()
  search?: string;

  @QueryArray({ optional: true, mapFn: (v) => parseInt(v, 10) })
  @IsInt({ each: true })
  ids?: number[];

}

/** The only details available to those that can pick a user, but not list users */
export type UserLookupResult = Pick<User, 'id' | 'title' | 'firstName' | 'lastName' | 'fullName'>;
