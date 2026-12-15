import { dataParts } from '../../scripts/locale-data';
import { config } from '../../src/config';
import {
  addLocaleData,
  createFramework,
  hasLanguage,
  type LocaleData,
  loadLocale,
} from '../../src/core';
import { resolveLocale } from '../../src/core/framework';
import { tagLanguage } from '../../src/language-tag';

// Locale data from the data modules, all of a language's, added on first use.
const framework = createFramework({}, config);

export const locale = (id: string): LocaleData => {
  const language = tagLanguage(resolveLocale(id).tag);
  if (!hasLanguage(framework.store, language)) {
    addLocaleData(framework, ...(dataParts(language) || []));
  }
  return loadLocale(framework, id);
};

/** Number of distinct inputs each benchmark cycles through (power of two). */
export const N = 1024;

/** Returns a counter function cycling through 0..N-1. */
export const counter = (): (() => number) => {
  let i = 0;
  return () => i++ & (N - 1);
};
