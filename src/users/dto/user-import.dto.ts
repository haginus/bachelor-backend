import { IsIn } from "class-validator";
import { IsIntId } from "../../lib/decorators/is-int-id.decorator";
import { UserType } from "../../lib/enums/user-type.enum";

export class UserImportSpecificationQueryDto {

  @IsIn([UserType.Student, UserType.Teacher])
  role!: typeof UserType.Student | typeof UserType.Teacher;

}

export class UserImportDto extends UserImportSpecificationQueryDto {

  /** Required for students */
  @IsIntId({ optional: true })
  studyProgramId?: number;

}
