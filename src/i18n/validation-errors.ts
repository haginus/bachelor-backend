import {
  getMetadataStorage,
  ValidationError,
  ValidatorOptions,
} from 'class-validator';
import resources from './resources';
import { translate } from './translate';

export function localizeValidationErrors(
  errors: ValidationError[],
  options: ValidatorOptions = {},
  parents: string[] = [],
): ValidationError[] {
  return errors.map((error) => {
    const name = Object.hasOwn(resources.en.common.property, error.property)
      ? translate(
          `common.property.${error.property as keyof typeof resources.en.common.property}`,
        )
      : error.property;
    const path = [...parents, name].filter(Boolean);
    const metadata = error.target
      ? getMetadataStorage().getTargetValidationMetadatas(
          error.target.constructor,
          '',
          options.always ?? false,
          options.strictGroups ?? false,
          options.groups,
        )
      : [];
    const constraints = Object.fromEntries(
      Object.entries(error.constraints ?? {}).map(([constraint, message]) => {
        const validation = metadata.find(
          (item) =>
            item.propertyName === error.property &&
            (item.name === constraint || item.type === constraint),
        );
        // These built-in messages bypass dismissDefaultMessages in class-validator.
        const builtInMessage =
          constraint === 'whitelistValidation' ||
          constraint === 'unknownValue' ||
          (constraint === 'nestedValidation' &&
            (!validation?.message ||
              (typeof validation.message === 'string' &&
                /^(each value in )?nested property \$property must be either object or array$/.test(
                  validation.message,
                ))));
        if (message && !builtInMessage) return [constraint, message];
        const key = Object.hasOwn(resources.en.common.validation, constraint)
          ? (constraint as keyof typeof resources.en.common.validation)
          : '_default';
        return [
          constraint,
          translate(`common.validation.${key}`, {
            property: path.join(' → '),
            constraints: validation?.constraints ?? [],
          }),
        ];
      }),
    );
    return {
      ...error,
      constraints,
      children: localizeValidationErrors(error.children ?? [], options, path),
    };
  });
}

export function validationMessages(errors: ValidationError[]): string[] {
  return errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...validationMessages(error.children ?? []),
  ]);
}
