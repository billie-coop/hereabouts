import { dataParts } from '../../../scripts/locale-data';
import { config } from '../../../src/config';
import {
  addData,
  buildOrigin,
  buildSectionMap,
  createDataStore,
  dataGet,
  hasLanguage,
  type LocaleData,
  localeData,
} from '../../../src/core';
import { buildSchema } from '../../../src/core/internals/schema';
import { tagLanguage } from '../../../src/language-tag';
import { resolveLanguageTag, resolveLocaleId } from '../../../src/locale';
import { createLRU, lruGet, lruSet } from '../../../src/utils';

const origin = buildOrigin(config);
const schema = buildSchema(origin);
const sections = buildSectionMap(schema);
const store = createDataStore();
const bundleCache = createLRU<LocaleData>(15);

/**
 * The locale data for a language tag, from every data module of its language.
 */
export const languageBundle = (tag: string): LocaleData => {
  let bundle = lruGet(bundleCache, tag);
  if (bundle === undefined) {
    const locale = resolveLanguageTag(tag);
    const language = tagLanguage(locale);
    if (!hasLanguage(store, language)) {
      addData(store, dataParts(language) || []);
    }
    const b = dataGet(store, sections, locale);
    if (b === undefined) {
      throw new Error(`no locale data for ${tag}`);
    }
    bundle = localeData(resolveLocaleId(tag), b, schema, origin.indices, config);
    lruSet(bundleCache, tag, bundle);
  }
  return bundle;
};
