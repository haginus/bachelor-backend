import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class SignInWithIdentityDto {

  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  code!: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  codeVerifier?: string;

}
