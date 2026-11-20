import {
  ArgumentMetadata,
  Injectable,
  Scope,
  ValidationPipe,
  Inject,
  BadRequestException,
} from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Request } from 'express';
import { JwtPayload } from '../../lib/interfaces/jwt-payload.interface';
import {
  localizeValidationErrors,
  validationMessages,
} from '../../i18n/validation-errors';

@Injectable({ scope: Scope.REQUEST })
export class AppValidationPipe extends ValidationPipe {
  constructor(@Inject(REQUEST) private readonly request: Request) {
    super({
      transform: true,
      whitelist: true,
      always: true,
      dismissDefaultMessages: true,
    });
    this.exceptionFactory = (errors) =>
      new BadRequestException(
        validationMessages(
          localizeValidationErrors(errors, this.validatorOptions),
        ),
      );
  }

  async transform(value: any, metadata: ArgumentMetadata) {
    const user = this.request.user as JwtPayload | undefined;
    const groups = user ? [`type:${user.type}`] : [];
    this.transformOptions = {
      ...this.transformOptions,
      groups,
    };
    this.validatorOptions = {
      ...this.validatorOptions,
      groups,
    };
    return super.transform(value, metadata);
  }
}
