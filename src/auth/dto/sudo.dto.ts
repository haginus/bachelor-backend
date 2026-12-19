import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

/** Either an FMI Identity code, or the password of an account that is not linked to FMI Identity. */
export class SudoDto {

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  codeVerifier?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  password?: string;

}
