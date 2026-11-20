import {
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { SentryExceptionCaptured } from '@sentry/nestjs';
import { I18nContext } from 'nestjs-i18n';
import { translate, TranslationKey } from './translate';
import { DEFAULT_LANGUAGE } from './types';

const statusKeys: Partial<Record<number, TranslationKey>> = {
  400: 'common.http.badRequest',
  401: 'common.http.unauthorized',
  403: 'common.http.forbidden',
  404: 'common.http.notFound',
  405: 'common.http.methodNotAllowed',
  409: 'common.http.conflict',
  413: 'common.http.payloadTooLarge',
  415: 'common.http.unsupportedMediaType',
  422: 'common.http.unprocessableEntity',
  429: 'common.http.tooManyRequests',
  500: 'common.http.internal',
  503: 'common.http.serviceUnavailable',
};

const defaultMessages = new Set([
  'Bad Request',
  'Unauthorized',
  'Forbidden',
  'Forbidden resource',
  'Not Found',
  'Method Not Allowed',
  'Conflict',
  'Payload Too Large',
  'Unsupported Media Type',
  'Unprocessable Entity',
  'Internal Server Error',
  'Internal server error',
  'Service Unavailable',
  'ThrottlerException: Too Many Requests',
  'Too Many Requests',
]);

const pipeMessages: Record<string, TranslationKey> = {
  'Validation failed (numeric string is expected)':
    'common.http.invalidInteger',
  'Validation failed (boolean string is expected)':
    'common.http.invalidBoolean',
  'Validation failed (parsable array expected)': 'common.http.invalidArray',
  'Validation failed (uuid is expected)': 'common.http.invalidUuid',
};

@Catch()
export class I18nExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(I18nExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  @SentryExceptionCaptured()
  catch(exception: unknown, host: ArgumentsHost): void {
    const httpErrorStatus =
      typeof exception === 'object' &&
      exception !== null &&
      'statusCode' in exception &&
      typeof exception.statusCode === 'number' &&
      exception.statusCode >= 400 &&
      exception.statusCode <= 599
        ? exception.statusCode
        : undefined;
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : (httpErrorStatus ?? HttpStatus.INTERNAL_SERVER_ERROR);
    const raw =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const body =
      typeof raw === 'object' && raw !== null
        ? ({ ...raw } as Record<string, unknown>)
        : {};
    const fallback = statusKeys[status]
      ? translate(statusKeys[status])
      : (HttpStatus[status]?.replaceAll('_', ' ') ??
        translate('common.http.internal'));
    const localizeDefault = (message: unknown): unknown => {
      if (typeof message !== 'string') return message;
      if (Object.hasOwn(pipeMessages, message))
        return translate(pipeMessages[message]);
      const arrayItem =
        /^\[(\d+)\] item must be a (number|boolean value|string)$/.exec(
          message,
        );
      if (arrayItem) {
        const key =
          arrayItem[2] === 'number'
            ? 'common.http.invalidNumberItem'
            : arrayItem[2] === 'boolean value'
              ? 'common.http.invalidBooleanItem'
              : 'common.http.invalidStringItem';
        return translate(key, { index: arrayItem[1] });
      }
      if (
        defaultMessages.has(message) ||
        (status === 404 &&
          /^Cannot (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) /.test(message))
      )
        return fallback;
      return message;
    };
    const message =
      body['message'] ?? (typeof raw === 'string' ? raw : fallback);
    body['message'] = Array.isArray(message)
      ? message.map(localizeDefault)
      : localizeDefault(message);
    body['statusCode'] = status;
    if ('error' in body) body['error'] = localizeDefault(body['error']);
    if (!(exception instanceof HttpException) && httpErrorStatus === undefined)
      this.logger.error(
        'Unhandled API error',
        exception instanceof Error ? exception.stack : undefined,
      );
    const response = host.switchToHttp().getResponse();
    const adapter = this.adapterHost.httpAdapter;
    if (adapter.isHeadersSent(response)) return;
    adapter.setHeader(
      response,
      'Content-Language',
      I18nContext.current(host)?.lang ?? DEFAULT_LANGUAGE,
    );
    adapter.reply(response, body, status);
  }
}
