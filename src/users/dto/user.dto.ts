import { Transform, Type } from "class-transformer";
import { IsDateString, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, ValidateNested } from "class-validator";
import { OptionalText } from "../../lib/decorators/optional-text.decorator";
import { CivilStatus } from "../../lib/enums/civil-status.enum";
import { TrimString } from "../../lib/transformers/trim-string.transformer";
import { IsCnp } from "../../lib/validators/is-cnp.validator";

const BlankToNull = () => Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value);

/** ISO 3166-1 alpha-2 */
const COUNTRY_CODE = /^[A-Z]{2}$/;

export class PlaceOfBirthDto {

  @BlankToNull()
  @IsOptional()
  @Matches(COUNTRY_CODE)
  country?: string | null;

  @OptionalText(128)
  region?: string | null;

  @OptionalText(128)
  locality?: string | null;

}

export class AddressDto extends PlaceOfBirthDto {

  @OptionalText(255)
  street?: string | null;

  @OptionalText(32)
  number?: string | null;

  @OptionalText(32)
  building?: string | null;

  @OptionalText(32)
  stair?: string | null;

  @OptionalText(32)
  floor?: string | null;

  @OptionalText(32)
  apartment?: string | null;

}

/** Details that are left out do not change. */
export class UserDto {

  @OptionalText(255)
  title?: string | null;

  @OptionalText(255)
  position?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @TrimString()
  firstName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @TrimString()
  lastName!: string;

  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  @TrimString()
  email!: string;

  @BlankToNull()
  @IsOptional()
  @IsCnp()
  cnp?: string | null;

  @OptionalText(16)
  identityCardNumber?: string | null;

  @OptionalText(16)
  passportNumber?: string | null;

  @OptionalText(16)
  residencePermitNumber?: string | null;

  @OptionalText(255)
  birthLastName?: string | null;

  @OptionalText(32)
  parentInitial?: string | null;

  @OptionalText(255)
  fatherFirstName?: string | null;

  @OptionalText(255)
  motherFirstName?: string | null;

  /** YYYY-MM-DD */
  @BlankToNull()
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  dateOfBirth?: string | null;

  @IsOptional()
  @IsEnum(CivilStatus)
  civilStatus?: CivilStatus | null;

  @BlankToNull()
  @IsOptional()
  @Matches(COUNTRY_CODE)
  citizenship?: string | null;

  @OptionalText(128)
  ethnicity?: string | null;

  @BlankToNull()
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  personalEmail?: string | null;

  @OptionalText(32)
  mobile?: string | null;

  @OptionalText(32)
  landline?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  address?: AddressDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => PlaceOfBirthDto)
  placeOfBirth?: PlaceOfBirthDto;

}
