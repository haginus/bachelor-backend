export const APP_LANGUAGES = ['ro', 'en'] as const;
export type AppLocaleId = (typeof APP_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: AppLocaleId = 'ro';

export function normalizeLanguage(
  language: string | null | undefined,
): AppLocaleId {
  return language?.toLowerCase().split(/[-_]/)[0] === 'en'
    ? 'en'
    : DEFAULT_LANGUAGE;
}

export type TranslatableString = {
  [localeId in AppLocaleId]?: string;
};
