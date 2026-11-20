import 'nestjs-i18n';
import resources from './resources';

declare module 'nestjs-i18n' {
  interface I18nCustomTypeOptions {
    resources: typeof resources.en;
  }
}
