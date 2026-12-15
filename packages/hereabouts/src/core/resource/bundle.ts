import {
  type LanguageTag,
  tagExtensionSubtags,
  tagLanguage,
  tagRegion,
  tagScript,
} from '../../language-tag';
import { getPluralRules, type PluralRules } from '../../plurals';
import type { PrimitiveBundle } from '../../types';

/**
 * All strings for one locale, plus a few precomputed properties of its language tag. Plain data;
 * read strings with `bundleGet(bundle, offset)` (normally through the schema accessors).
 *
 * @public
 */
export interface Bundle extends PrimitiveBundle {
  readonly tag: LanguageTag;
  /** e.g. 'en-US', precomputed for fast lookups into region-keyed maps */
  readonly languageRegion: string;
  /** e.g. 'en-Latn' */
  readonly languageScript: string;
  /** Calendar system from the 'u-ca' extension, or '' to use the region's preference. */
  readonly calendarSystem: string;
  /** Number system from the 'u-nu' extension, or 'default'. */
  readonly numberSystem: string;
  /** Cardinal and ordinal plural rules for the locale. */
  readonly plurals: PluralRules;
}

/**
 * Read the string at the given offset. Throws, naming the import to add, when the offset's
 * section of the locale data was not imported.
 *
 * @public
 */
export const bundleGet = (bundle: PrimitiveBundle, offset: number): string => {
  const s = bundle.strings[offset];
  if (s === undefined && bundle.missing !== undefined) {
    return bundle.missing(offset);
  }
  return s || '';
};

/**
 * Build the bundle for a resolved language tag from its string table.
 *
 * @internal
 */
export const stringBundle = (
  id: string,
  tag: LanguageTag,
  strings: readonly (string | undefined)[],
  missing?: (offset: number) => string,
): Bundle => {
  const language = tagLanguage(tag);
  const region = tagRegion(tag);

  // Empty string will select the preferred calendar for the region.
  let calendarSystem = '';
  let numberSystem = 'default';

  // See if there are unicode extensions for number and calendar systems.
  for (const subtag of tagExtensionSubtags(tag, 'u')) {
    if (subtag.startsWith('nu-')) {
      numberSystem = subtag.substring(3);
    } else if (subtag.startsWith('ca-')) {
      calendarSystem = subtag.substring(3);
    }
  }

  return {
    id,
    language,
    region,
    strings,
    missing,
    tag,
    languageRegion: `${language}-${region}`,
    languageScript: `${language}-${tagScript(tag)}`,
    calendarSystem,
    numberSystem,
    plurals: getPluralRules(language, region),
  };
};
