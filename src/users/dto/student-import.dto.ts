import { IsEmail, IsEnum, IsNotEmpty, IsNumberString, IsOptional, IsString, MaxLength } from "class-validator";
import { FundingForm } from "../../lib/enums/funding-form.enum";
import { Transform } from "class-transformer";
import { unaccent } from "../../lib/utils";
import { TrimString } from "../../lib/transformers/trim-string.transformer";
import { CsvColumn } from "../../lib/decorators/csv-column.decorator";
import { IsYear } from "../../lib/decorators/is-year.decorator";
import { IsCnp } from "../../lib/validators/is-cnp.validator";
import { translate } from '../../i18n/translate';

export class StudentImportDto {

  @CsvColumn({
    order: 1,
    entityPropertyPath: 'user.lastName',
    name: 'Nume',
    required: true,
    description: 'Numele de familie al studentului',
    type: 'string',
    example: 'Popescu'
  })
  @IsString()
  @IsNotEmpty()
  @TrimString()
  lastName!: string;

  @CsvColumn({
    order: 2,
    entityPropertyPath: 'user.firstName',
    name: 'Prenume',
    required: true,
    description: 'Prenumele studentului',
    type: 'string',
    example: 'Ion'
  })
  @IsString()
  @IsNotEmpty()
  @TrimString()
  firstName!: string;

  @CsvColumn({
    order: 3,
    entityPropertyPath: 'user.cnp',
    name: 'CNP',
    required: false,
    description: 'Codul numeric personal al studentului, dacă acesta are unul',
    type: 'string',
    example: '2910706125181'
  })
  @IsOptional()
  @TrimString()
  @IsCnp()
  cnp?: string | null;

  @CsvColumn({
    order: 4,
    entityPropertyPath: 'user.email',
    name: 'E-mail',
    required: true,
    description: 'Adresa de e-mail a studentului',
    type: 'string',
    example: 'ion.popescu@s.unibuc.ro'
  })
  @IsEmail()
  @IsNotEmpty()
  @TrimString()
  email!: string;

  @CsvColumn({
    order: 5,
    entityPropertyPath: 'groupName',
    name: 'Grupă',
    required: true,
    description: 'Grupa studentului',
    type: 'string',
    example: '131'
  })
  @IsNumberString()
  @IsNotEmpty()
  @TrimString()
  groupName!: string;


  @CsvColumn({
    order: 6,
    entityPropertyPath: 'promotionYear',
    name: 'Promoție',
    required: true,
    description: 'Promoția studentului, adică anul în care a terminat studiile universitare',
    type: 'string',
    example: '2026'
  })
  @IsYear()
  promotionYear!: number;

  @CsvColumn({
    order: 7,
    entityPropertyPath: 'enrollmentNumber',
    name: 'Număr matricol',
    required: true,
    description: 'Numărul matricol al studentului',
    type: 'string',
    example: '123/2023'
  })
  @IsString()
  @IsNotEmpty()
  @TrimString()
  @MaxLength(64)
  enrollmentNumber!: string;

  @CsvColumn({
    order: 8,
    entityPropertyPath: 'enrollmentYear',
    name: 'An înmatriculare',
    required: true,
    description: 'Anul în care studentul s-a înmatriculat la facultate',
    type: 'string',
    example: '2023'
  })
  @IsYear()
  enrollmentYear!: number;

  @CsvColumn({
    order: 9,
    entityPropertyPath: 'fundingForm',
    name: 'Formă finanțare',
    required: true,
    description: 'Forma de finanțare a studentului, buget sau taxă',
    anyOf: ['buget', 'taxă'],
    type: 'string',
    example: 'buget'
  })
  @IsEnum(FundingForm, { message: () => translate('common.validation.fundingForm') })
  @IsNotEmpty()
  @Transform(({ value }) => {
    const formattedValue = unaccent(value.toString().toLowerCase().trim());
    if(formattedValue === 'buget') {
      return FundingForm.Budget;
    } else if(formattedValue === 'taxa') {
      return FundingForm.Tax;
    }
    return value;
  })
  fundingForm!: FundingForm;
  
}
