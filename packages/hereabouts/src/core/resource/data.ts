import {
  type LanguageTag,
  languageTag,
  tagCompact,
  tagExtensions,
  tagHasLanguage,
  tagHasRegion,
  tagHasScript,
  tagLanguage,
  tagPrivateUse,
  tagRegion,
  tagScript,
  tagVariant,
} from '../../language-tag';
import { resolveLanguageTag } from '../../locale';
import { type Bundle, stringBundle } from './bundle';
import type { SectionMap } from './sections';

/**
 * A language's core data (`@billie-coop/hereabouts/data/<language>`, with `defaultRegion`) or
 * one of its optional sections (`.../data/<language>/<section>`).
 *
 * @public
 */
export interface SectionsPart {
  readonly language: string;
  readonly script: string;
  /** The region the core data is for; only on the core part. */
  readonly defaultRegion?: string;
  /** Every script CLDR has for the language, space-separated; only on the core part. */
  readonly scripts?: string;
  /** The script's other CLDR regions, space-separated; only on the core part. */
  readonly regions?: string;
  /** The strings of each section, in offset order. Holes are empty strings. */
  readonly sections: { readonly [section: string]: readonly (string | undefined)[] };
}

/**
 * One region's differences from its parent (`.../data/<language>/regions/<region>`).
 *
 * @public
 */
export interface RegionPart {
  readonly language: string;
  readonly script: string;
  readonly region: string;
  /** The CLDR parent region (en-150 for en-AT), or null when the parent is the core data. */
  readonly parent: RegionPart | null;
  /** Offset and string pairs. */
  readonly changes: readonly (number | string)[];
}

/**
 * Anything a module under `@billie-coop/hereabouts/data` exports. `.../regions` exports an array.
 *
 * @public
 */
export type DataPart = SectionsPart | RegionPart | readonly DataPart[];

/**
 * The data added for one language and script.
 *
 * @public
 */
export interface ScriptData {
  readonly language: string;
  readonly script: string;
  /** The region of the core data; '' until the core data is added. */
  defaultRegion: string;
  /** Every script CLDR has for the language, space-separated, from the core data. */
  cldrScripts: string;
  /** The script's other CLDR regions, space-separated, from the core data. */
  cldrRegions: string;
  /** Strings of each section added, in offset order. */
  readonly sections: { [section: string]: readonly (string | undefined)[] };
  /** Regions added, with their parents. */
  readonly regions: { [region: string]: RegionPart };
}

/**
 * The locale data an application has added, by language and script.
 *
 * @public
 */
export interface DataStore {
  /** By language and script ('en-Latn'). */
  readonly scripts: { [languageScript: string]: ScriptData };
  /** A script with core data, for each language that has any. */
  readonly defaultScript: { [language: string]: string };
  /** Changes when data is added, so locales built before are rebuilt. */
  version: number;
}

/**
 * An empty store.
 *
 * @public
 */
export const createDataStore = (): DataStore => ({ scripts: {}, defaultScript: {}, version: 0 });

const scriptData = (store: DataStore, language: string, script: string): ScriptData => {
  const key = `${language}-${script}`;
  let d = store.scripts[key];
  if (d === undefined) {
    d = {
      language,
      script,
      defaultRegion: '',
      cldrScripts: '',
      cldrRegions: '',
      sections: {},
      regions: {},
    };
    store.scripts[key] = d;
  }
  return d;
};

const add = (store: DataStore, part: DataPart): void => {
  if (isArray(part)) {
    for (const p of part) {
      add(store, p);
    }
  } else if ('sections' in part) {
    const d = scriptData(store, part.language, part.script);
    if (part.defaultRegion) {
      d.defaultRegion = part.defaultRegion;
      d.cldrScripts = part.scripts || '';
      d.cldrRegions = part.regions || '';
      if (store.defaultScript[part.language] === undefined) {
        store.defaultScript[part.language] = part.script;
      }
    }
    for (const name of Object.keys(part.sections)) {
      d.sections[name] = part.sections[name];
    }
  } else {
    for (let r: RegionPart | null = part; r; r = r.parent) {
      scriptData(store, r.language, r.script).regions[r.region] = r;
    }
  }
};

const isArray = (x: DataPart): x is readonly DataPart[] => Array.isArray(x);

/**
 * Add imported locale data to the store.
 *
 * @public
 */
export const addData = (store: DataStore, parts: readonly DataPart[]): void => {
  for (const part of parts) {
    add(store, part);
  }
  store.version++;
};

/**
 * Whether the store has a language's core data.
 *
 * @public
 */
export const hasLanguage = (store: DataStore, language: string): boolean =>
  store.defaultScript[language] !== undefined;

/**
 * The languages whose core data the store has.
 *
 * @public
 */
export const dataLanguages = (store: DataStore): string[] => Object.keys(store.defaultScript);

const IMPORT = '@billie-coop/hereabouts/data';

// Throws for an offset whose section was not imported, naming the import.
const missing =
  (map: SectionMap, dir: string) =>
  (offset: number): string => {
    const id = map.ids[offset];
    if (id === undefined) {
      // Outside the schema: as for any other missing string.
      return '';
    }
    const section = map.names[id];
    throw new Error(
      `Locale data section "${section}" is not loaded for ${dir}: import '${IMPORT}/${dir}/${section}'`,
    );
  };

/**
 * What loading a locale does when CLDR has its region or script but that data wasn't imported:
 * use the language's default region or locale quietly (`'silent'`), the same with a
 * `console.warn` that names the import (`'warn'`), or throw an error that names it (`'throw'`).
 * Regions and scripts CLDR doesn't have (fr-US) always use the default, quietly.
 *
 * @public
 */
export type LocaleFallback = 'silent' | 'warn' | 'throw';

const listed = (list: string, item: string): boolean => ` ${list} `.includes(` ${item} `);

/**
 * Build the bundle for a tag from the store, or undefined when the store doesn't have the tag's
 * language. Uses the language's default locale when the tag's script isn't loaded, and the
 * script's default region when the tag's region isn't loaded (the tag is changed to match);
 * `fallback` says how loudly, when CLDR has the script or region (default `'silent'`).
 *
 * @public
 */
export const dataGet = (
  store: DataStore,
  map: SectionMap,
  tag: LanguageTag,
  fallback: LocaleFallback = 'silent',
): Bundle | undefined => {
  if (!tagHasLanguage(tag) || !tagHasScript(tag) || !tagHasRegion(tag)) {
    tag = resolveLanguageTag(tag);
  }
  const language = tagLanguage(tag);
  if (store.defaultScript[language] === undefined) {
    return undefined;
  }
  // The language's likely script ('Hans' for zh) names its data/<language> modules.
  const likely = tagScript(resolveLanguageTag(languageTag(language)));
  const loaded = (script: string): ScriptData | undefined => {
    const x = store.scripts[`${language}-${script}`];
    return x?.defaultRegion ? x : undefined;
  };
  // A script that isn't loaded falls back to the language's default locale (script and region).
  const script = tagScript(tag);
  let d = loaded(script);
  let region = tagRegion(tag);
  let variant = tagVariant(tag);
  // The import that would have had the locale, when CLDR has it.
  let wanted = '';
  if (d === undefined) {
    d = loaded(likely) || (loaded(store.defaultScript[language]) as ScriptData);
    if (listed(d.cldrScripts, script)) {
      wanted = script === likely ? language : `${language}-${script}`;
    }
    region = d.defaultRegion;
    variant = '';
  } else if (region !== d.defaultRegion && d.regions[region] === undefined) {
    if (listed(d.cldrRegions, region)) {
      wanted = `${d.script === likely ? language : `${language}-${d.script}`}/regions/${region}`;
    }
    region = d.defaultRegion;
  }
  if (tagScript(tag) !== d.script || tagRegion(tag) !== region || tagVariant(tag) !== variant) {
    const requested = tagCompact(tag);
    tag = languageTag(language, d.script, region, variant, tagExtensions(tag), tagPrivateUse(tag));
    if (wanted && fallback !== 'silent') {
      const msg = `Locale data for ${requested} is not loaded, so ${tagCompact(tag)} is used: import '${IMPORT}/${wanted}'`;
      if (fallback === 'throw') {
        throw new Error(msg);
      }
      console.warn(msg);
    }
  }

  // Lay out the loaded sections; offsets of the others stay undefined.
  const offsets = sectionOffsets(map);
  const strings: (string | undefined)[] = new Array(map.ids.length);
  const present = new Uint8Array(map.names.length);
  for (const name of Object.keys(d.sections)) {
    const id = map.names.indexOf(name);
    if (id === -1) {
      continue;
    }
    present[id] = 1;
    const values = d.sections[name];
    const o = offsets[id];
    for (let i = 0; i < o.length; i++) {
      strings[o[i]] = values[i] || '';
    }
  }

  // Apply the region's changes, and its parents' before them.
  const chain: RegionPart[] = [];
  for (let r: RegionPart | null = d.regions[region] || null; r; r = r.parent) {
    chain.unshift(r);
  }
  for (const r of chain) {
    const c = r.changes;
    for (let i = 0; i < c.length; i += 2) {
      const offset = c[i] as number;
      if (present[map.ids[offset]]) {
        strings[offset] = c[i + 1] as string;
      }
    }
  }

  const dir = d.script === likely ? language : `${language}-${d.script}`;
  return stringBundle(tagCompact(tag), tag, strings, missing(map, dir));
};

const OFFSETS = new WeakMap<SectionMap, number[][]>();

// Offsets of each section, ascending.
const sectionOffsets = (map: SectionMap): number[][] => {
  let o = OFFSETS.get(map);
  if (o === undefined) {
    o = map.names.map(() => []);
    for (let i = 0; i < map.ids.length; i++) {
      o[map.ids[i]].push(i);
    }
    OFFSETS.set(map, o);
  }
  return o;
};
