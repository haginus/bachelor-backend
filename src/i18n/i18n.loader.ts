import { I18nLoader, I18nTranslation } from 'nestjs-i18n';
import resources from './resources';

export class AppI18nLoader extends I18nLoader {
  async languages(): Promise<string[]> {
    return Object.keys(resources);
  }

  async load(): Promise<I18nTranslation> {
    return resources;
  }
}
