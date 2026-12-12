import { availableLocales, getMain } from '../../../cldr';

/**
 * Copy an object's keys into a set.
 */
const addKeys = (obj: any, set: Set<string>) => Object.keys(obj || {}).forEach((v) => set.add(v));

/**
 * Copy an object's date skeletons into a set. Skips CLDR 49's `intervalFormatRanges` (an object of
 * range patterns, not a skeleton) and its ordinal day-of-month skeletons (`ddd`, as in
 * "MMM ddd" for "Jan 1st"), which the date formatter doesn't support: it would print them as
 * "01".
 */
const addSkeletons = (obj: any, set: Set<string>) =>
  Object.keys(obj || {}).forEach((v) => {
    if (v !== 'intervalFormatRanges' && !v.includes('ddd')) {
      set.add(v);
    }
  });

const nestedKeys = (obj: any): any => {
  const r: any = {};
  Object.keys(obj || {}).forEach((k) => {
    for (const key of Object.keys(obj[k])) {
      r[key] = 1;
    }
  });
  return r;
};

const unique = (values: string[]): string[] => {
  const set = new Set<string>();
  values.forEach((v) => set.add(v));
  return sorted(set);
};

/**
 * Sort an array and return it.
 */
const sorted = (set: Set<string>) => {
  const list: string[] = [];
  set.forEach((e) => list.push(e));
  list.sort();
  return list;
};

/**
 * Extracts a set of CLDR symbols by scanning the entire dataset.
 */
export const getSymbols = (): any => {
  const locales = availableLocales();

  // Containers for extracted values.
  const timeZoneIds = new Set<string>();
  const metaZoneIds = new Set<string>();
  const contextTransforms = new Set<string>();
  const currencies = new Set<string>();
  const languages = new Set<string>();
  const scripts = new Set<string>();
  const territories = new Set<string>();
  const unitsRaw = new Set<string>();

  const gregorianAvailableFormats = new Set<string>();
  const buddhistAvailableFormats = new Set<string>();
  const persianAvailableFormats = new Set<string>();
  const japaneseAvailableFormats = new Set<string>();

  const gregorianPluralFormats = new Set<string>();
  const buddhistPluralFormats = new Set<string>();
  const persianPluralFormats = new Set<string>();
  const japanesePluralFormats = new Set<string>();

  const gregorianIntervalFormats = new Set<string>();
  const buddhistIntervalFormats = new Set<string>();
  const persianIntervalFormats = new Set<string>();
  const japaneseIntervalFormats = new Set<string>();

  locales.forEach((lang) => {
    console.warn(`Scanning '${lang}'..`);

    // Add keys for nested objects to their corresponding sets.
    const main = getMain(lang);

    addKeys(main.ContextTransforms.contextTransforms, contextTransforms);
    addKeys(main.Currencies.currencyIds, currencies);
    addKeys(main.Units.unitIds, unitsRaw);
    addKeys(nestedKeys(main.Names.languages.displayName), languages);
    addKeys(nestedKeys(main.Names.scripts.displayName), scripts);
    addKeys(main.Territories.territories, territories);
    addKeys(main.TimeZoneNames.timeZoneIds, timeZoneIds);
    addKeys(main.TimeZoneNames.metaZoneIds, metaZoneIds);

    addSkeletons(main.Gregorian.availableFormats, gregorianAvailableFormats);
    addSkeletons(main.Buddhist.availableFormats, buddhistAvailableFormats);
    addSkeletons(main.Persian.availableFormats, persianAvailableFormats);
    addSkeletons(main.Japanese.availableFormats, japaneseAvailableFormats);

    addKeys(nestedKeys(main.Gregorian.pluralFormats), gregorianPluralFormats);
    addKeys(nestedKeys(main.Buddhist.pluralFormats), buddhistPluralFormats);
    addKeys(nestedKeys(main.Persian.pluralFormats), persianPluralFormats);
    addKeys(nestedKeys(main.Japanese.pluralFormats), japanesePluralFormats);

    addSkeletons(main.Gregorian.intervalFormats, gregorianIntervalFormats);
    addSkeletons(main.Buddhist.intervalFormats, buddhistIntervalFormats);
    addSkeletons(main.Persian.intervalFormats, persianIntervalFormats);
    addSkeletons(main.Japanese.intervalFormats, japaneseIntervalFormats);
  });

  const unitCategories = unique(sorted(unitsRaw).map((u) => u.split('-')[0]));

  return {
    metaZoneIds: sorted(metaZoneIds),
    timeZoneIds: sorted(timeZoneIds),
    units: sorted(unitsRaw),
    unitCategories: unitCategories,
    contextTransforms: sorted(contextTransforms),
    currencies: sorted(currencies),
    languages: sorted(languages),
    scripts: sorted(scripts),
    territories: sorted(territories),

    gregorianAvailableFormats: sorted(gregorianAvailableFormats),
    buddhistAvailableFormats: sorted(buddhistAvailableFormats),
    persianAvailableFormats: sorted(persianAvailableFormats),
    japaneseAvailableFormats: sorted(japaneseAvailableFormats),

    gregorianPluralFormats: sorted(gregorianPluralFormats),
    buddhistPluralFormats: sorted(buddhistPluralFormats),
    persianPluralFormats: sorted(persianPluralFormats),
    japanesePluralFormats: sorted(japanesePluralFormats),

    gregorianIntervalFormats: sorted(gregorianIntervalFormats),
    buddhistIntervalFormats: sorted(buddhistIntervalFormats),
    persianIntervalFormats: sorted(persianIntervalFormats),
    japaneseIntervalFormats: sorted(japaneseIntervalFormats),
  };
};
