import { I18nContext, I18nTypeOptions, Path } from 'nestjs-i18n';
import resources from './resources';
import { normalizeLanguage, TranslatableString } from './types';

export function translateString(value: TranslatableString): string {
  return value[normalizeLanguage(I18nContext.current()?.lang)];
}

export type TranslationKey = Path<I18nTypeOptions['resources']>;

// Services and transaction helpers use the request's async-local context. Direct
// calls outside HTTP still get the Romanian fallback, without a global locale.
export function translate(
  key: TranslationKey,
  args: Record<string, unknown> = {},
): string {
  const context = I18nContext.current();
  if (context) return context.t(key, { args }) as string;

  let value: unknown = resources.ro;
  for (const part of key.split('.'))
    value = (value as Record<string, unknown>)?.[part];
  if (typeof value !== 'string')
    throw new Error(`Expected a text translation: ${key}`);
  return value.replace(/\{([\w.]+)\}/g, (placeholder, path: string) => {
    let argument: unknown = args;
    for (const part of path.split('.'))
      argument = (argument as Record<string, unknown>)?.[part];
    return argument == null ? placeholder : String(argument);
  });
}
