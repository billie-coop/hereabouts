import { type LanguageTag, tagCompact, tagLanguage } from '../language-tag';
import { type Locale, resolveLanguageTag } from '../locale';
import type { KeyIndexMap, Schema } from '../types';
import { createLRU, type LRU, lruGet, lruSet } from '../utils';

import { buildSchema } from './internals/schema';
import { type LocaleData, localeData } from './locale-data';
import {
  addData,
  createDataStore,
  type DataPart,
  type DataStore,
  dataGet,
  dataLanguages,
  type LocaleFallback,
} from './resource/data';
import { buildSectionMap, type SectionMap } from './resource/sections';
import { buildOrigin, type SchemaConfig } from './schema/code/index';
import { VERSION } from './utils/version';

const enum Messages {
  LOCALE_UNDEFINED = 'The "locale" argument is undefined',
}

/**
 * Options to initialize the library.
 *
 * @public
 */
export interface CLDROptions {
  /**
   * Log some messages.
   */
  debug?: boolean;

  /**
   * Locale data imported from `@billie-coop/hereabouts/data/...`: a language's core data
   * (`data/fr`), its optional sections (`data/fr/currency-names`) and its regions
   * (`data/fr/regions/CA`, or `data/fr/regions` for all of them). More can be added later with
   * `addLocaleData`.
   */
  data?: readonly DataPart[];

  /**
   * What loading a locale does when CLDR has its region or script but that data wasn't
   * imported (en-GB without `data/en/regions/GB`): `'warn'` (the default) uses the language's
   * default region or locale and logs a `console.warn` naming the import, `'throw'` throws an
   * error naming it, and `'silent'` uses the default without a word. Regions and scripts CLDR
   * doesn't have for a language (fr-US) always use the default, quietly.
   */
  localeFallback?: LocaleFallback;

  /**
   * Number of loaded locales to keep, so loading the same locale again returns the same
   * locale data (and its derived caches: number params, date patterns, message formatter).
   * Default 64.
   */
  localeCacheSize?: number;
}

/**
 * Loader state: the schema, the locale data added so far, and a cache of loaded locales.
 * Create one with `createFramework()` and load locales with `loadLocale()`.
 *
 * @public
 */
export interface Framework {
  readonly options: CLDROptions;
  readonly config: SchemaConfig;
  readonly schema: Schema;
  readonly indices: KeyIndexMap;
  /** Locale data added with the options or `addLocaleData`. */
  readonly store: DataStore;
  /** Section of each schema offset, built on first use. */
  readonly sections: () => SectionMap;
  /** Locale data already built, by locale id and resolved tag. */
  readonly localeCache: LRU<LocaleData>;
}

/**
 * Build the schema for the config the locale data is built with, and add the options' data.
 *
 * @public
 */
export const createFramework = (options: CLDROptions, config: SchemaConfig): Framework => {
  const origin = buildOrigin(config);
  const schema = buildSchema(origin, options.debug);
  const store = createDataStore();
  if (options.data) {
    addData(store, options.data);
  }
  let sectionMap: SectionMap | undefined;
  return {
    options,
    config,
    schema,
    indices: origin.indices,
    store,
    sections: () => {
      if (sectionMap === undefined) {
        sectionMap = buildSectionMap(schema);
      }
      return sectionMap;
    },
    localeCache: createLRU<LocaleData>(options.localeCacheSize || 64),
  };
};

/**
 * Add locale data imported from `@billie-coop/hereabouts/data/...`, for example after a dynamic
 * `import()`. Locales loaded before are rebuilt with it when they are loaded again.
 *
 * @public
 */
export const addLocaleData = (framework: Framework, ...data: DataPart[]): void =>
  addData(framework.store, data);

/**
 * Load a locale from the locale data added so far (or return the cached one). Throws when its
 * language's data hasn't been added, naming the import.
 *
 * @public
 */
export const loadLocale = (framework: Framework, locale: Locale | string): LocaleData => {
  if (locale === undefined) {
    throw new Error(Messages.LOCALE_UNDEFINED);
  }
  const resolved = typeof locale === 'string' ? resolveLocale(locale) : locale;
  const key = cacheKey(framework, resolved);
  const cached = lruGet(framework.localeCache, key);
  if (cached !== undefined) {
    return cached;
  }
  const bundle = dataGet(
    framework.store,
    framework.sections(),
    resolved.tag,
    framework.options.localeFallback || 'warn',
  );
  if (bundle === undefined) {
    const language = tagLanguage(resolved.tag);
    throw new Error(
      `No locale data for "${language}": import '@billie-coop/hereabouts/data/${language}'`,
    );
  }
  const data = localeData(resolved, bundle, framework.schema, framework.indices, framework.config);
  lruSet(framework.localeCache, key, data);
  return data;
};

/**
 * The languages whose locale data has been added, as a string for diagnostics.
 *
 * @public
 */
export const frameworkInfo = (framework: Framework): string =>
  `languages loaded: ${dataLanguages(framework.store).sort().join(' ')}`;

/**
 * Parse a locale identifier and resolve it. This returns a Locale object
 * that includes the original id string or tag's compact form, and
 * a resolved LanguageTag.
 *
 * @public
 */
export const resolveLocale = (id: string | LanguageTag): Locale => {
  const _id = typeof id === 'string' ? id : tagCompact(id);
  const tag = resolveLanguageTag(id);
  return { id: _id, tag };
};

// The id as given ('en_CA' and 'en-CA' are different ids), the tag it resolved to, and the
// version of the locale data (locales are rebuilt when data is added).
const cacheKey = (framework: Framework, locale: Locale): string =>
  `${locale.id}\u0000${tagCompact(locale.tag)}\u0000${framework.store.version}`;

/**
 * Return the library version.
 *
 * @public
 */
export const cldrVersion = (): string => VERSION;
