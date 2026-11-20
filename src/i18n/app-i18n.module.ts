import { Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AcceptLanguageResolver, I18nModule } from 'nestjs-i18n';
import { AppValidationPipe } from '../common/pipes/app-validation.pipe';
import { AppI18nLoader } from './i18n.loader';
import { I18nExceptionFilter } from './i18n-exception.filter';
import { DEFAULT_LANGUAGE } from './types';

@Module({
  imports: [
    I18nModule.forRoot({
      fallbackLanguage: DEFAULT_LANGUAGE,
      loader: AppI18nLoader,
      loaderOptions: {},
      resolvers: [
        { use: AcceptLanguageResolver, options: { matchType: 'loose' } },
      ],
    }),
  ],
  providers: [
    { provide: APP_PIPE, useClass: AppValidationPipe },
    { provide: APP_FILTER, useClass: I18nExceptionFilter },
  ],
  exports: [I18nModule],
})
export class AppI18nModule {}
