import { dataParts } from '../../../scripts/locale-data';
import { config } from '../../../src/config';
import {
  type CLDRFramework,
  type CLDROptions,
  cldrFramework,
  hasLanguage,
  type Locale,
  resolveLocale,
} from '../../../src/core';
import { tagLanguage } from '../../../src/language-tag';

/**
 * A framework that adds a language's locale data (every module of it) the first time a locale
 * of that language is loaded, as an app would after importing it.
 */
export const getCLDR = (options: CLDROptions = {}): CLDRFramework => {
  const cldr = cldrFramework({ debug: true, ...options }, config);
  return {
    ...cldr,
    get: (locale: Locale | string) => {
      if (locale === undefined) {
        return cldr.get(locale);
      }
      const language = tagLanguage(
        (typeof locale === 'string' ? resolveLocale(locale) : locale).tag,
      );
      if (!hasLanguage(cldr.framework.store, language)) {
        const parts = dataParts(language);
        if (parts) {
          cldr.add(...parts);
        }
      }
      return cldr.get(locale);
    },
  };
};
