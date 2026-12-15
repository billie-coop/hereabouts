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
import type { Schema } from '../../types';
import { type Bundle, stringBundle } from './bundle';
import { buildSectionMap, type SectionMap } from './sections';

/**
 * A language's core data, or one of its optional sections: `export default` of
 * `@billie-coop/hereabouts/data/<language>` and `.../data/<language>/<section>`.
 *
 * @public
 */
export interface SectionsPart {
  readonly l: string;
  readonly s: string;
  /** The language's default region, on the core part only. */
  readonly r?: string;
  /** Strings of each section, in offset order. Holes are empty strings. */
  readonly sections: { readonly [section: string]: readonly (string | undefined)[] };
}

/**
 * One region's differences from its parent: `.../data/<language>/regions/<region>`.
 *
 * @public
 */
export interface RegionPart {
  readonly l: string;
  readonly s: string;
  readonly r: string;
  /** The parent region (en-150 for en-AT), or null when it is the default region. */
  readonly parent: RegionPart | null;
  /** Offset and string pairs. */
  readonly d: readonly (number | string)[];
}

/**
 * Spellout rules for a language: `.../data/<language>/spellout`.
 *
 * @public
 */
export interface SpelloutPart {
  readonly l: string;
  readonly spellout: any;
}

/**
 * Anything imported from `@billie-coop/hereabouts/data`. Arrays (`.../regions`) are flattened.
 *
 * @public
 */
export type DataPart = SectionsPart | RegionPart | SpelloutPart | readonly DataPart[];

interface ScriptData {
  language: string;
  script: string;
  defaultRegion: string;
  sections: { [section: string]: readonly (string | undefined)[] };
  regions: { [region: string]: RegionPart };
}

/**
 * The locale data an application has registered, by language and script.
 *
 * @public
 */
export interface DataStore {
  readonly scripts: { [languageScript: string]: ScriptData };
  /** Default script of each language: the script of the first core part registered. */
  readonly defaultScript: { [language: string]: string };
  readonly spellout: { [language: string]: any };
  /** Changes when data is added, so cached locales can be rebuilt. */
  version: number;
}

/**
 * @public
 */
export const createDataStore = (): DataStore => ({
  scripts: {},
  defaultScript: {},
  spellout: {},
  version: 0,
});

const scriptData = (store: DataStore, language: string, script: string): ScriptData => {
  const key = `${language}-${script}`;
  let d = store.scripts[key];
  if (d === undefined) {
    d = { language, script, defaultRegion: '', sections: {}, regions: {} };
    store.scripts[key] = d;
  }
  return d;
};

/**
 * Register imported locale data.
 *
 * @public
 */
export const addData = (store: DataStore, parts: readonly DataPart[]): void => {
  for (const part of parts) {
    if (Array.isArray(part)) {
      addData(store, part);
    } else if ('spellout' in part) {
      store.spellout[part.l] = (part as SpelloutPart).spellout;
    } else if ('sections' in part) {
      const p = part as SectionsPart;
      const d = scriptData(store, p.l, p.s);
      if (p.r) {
        d.defaultRegion = p.r;
        if (store.defaultScript[p.l] === undefined) {
          store.defaultScript[p.l] = p.s;
        }
      }
      for (const name of Object.keys(p.sections)) {
        d.sections[name] = p.sections[name];
      }
    } else {
      let r: RegionPart | null = part as RegionPart;
      while (r) {
        scriptData(store, r.l, r.s).regions[r.r] = r;
        r = r.parent;
      }
    }
  }
  store.version++;
};

/**
 * Whether the store has core data for the language.
 *
 * @public
 */
export const hasLanguage = (store: DataStore, language: string): boolean =>
  store.defaultScript[language] !== undefined;

const IMPORT = '@billie-coop/hereabouts/data';

const missingSection = (dir: string, section: string): never => {
  throw new Error(
    `Locale data section "${section}" is not loaded for ${dir}: import '${IMPORT}/${dir}/${section}'`,
  );
};

/**
 * Assemble the bundle for a tag from the store, or undefined if its language is not loaded.
 * Falls back to the language's default script and the script's default region (dropping the
 * tag's region, as packs do) when the tag's are not loaded.
 *
 * @public
 */
export const dataGet = (
  store: DataStore,
  schema: Schema,
  sectionMap: () => SectionMap,
  tag: LanguageTag,
): Bundle | undefined => {
  if (!tagHasLanguage(tag) || !tagHasScript(tag) || !tagHasRegion(tag)) {
    tag = resolveLanguageTag(tag);
  }
  const language = tagLanguage(tag);
  const defaultScript = store.defaultScript[language];
  if (defaultScript === undefined) {
    return undefined;
  }
  let d = store.scripts[`${language}-${tagScript(tag)}`];
  if (d === undefined || !d.defaultRegion) {
    d = store.scripts[`${language}-${defaultScript}`];
  }
  let region = tagRegion(tag);
  if (region !== d.defaultRegion && d.regions[region] === undefined) {
    region = d.defaultRegion;
  }
  if (tagScript(tag) !== d.script || tagRegion(tag) !== region) {
    tag = languageTag(
      language,
      d.script,
      region,
      tagVariant(tag),
      tagExtensions(tag),
      tagPrivateUse(tag),
    );
  }
  void schema;

  const map = sectionMap();
  const size = map.ids.length;
  const strings: (string | undefined)[] = new Array(size);
  const offsets = sectionOffsets(map);
  const loaded = new Uint8Array(map.names.length);
  for (const name of Object.keys(d.sections)) {
    const id = map.names.indexOf(name);
    if (id === -1) {
      continue;
    }
    loaded[id] = 1;
    const values = d.sections[name];
    const o = offsets[id];
    for (let i = 0; i < o.length; i++) {
      strings[o[i]] = values[i] || '';
    }
  }

  // Apply the region and its parents, root first.
  const chain: RegionPart[] = [];
  for (let r: RegionPart | null = d.regions[region] || null; r; r = r.parent) {
    chain.unshift(r);
  }
  for (const r of chain) {
    for (let i = 0; i < r.d.length; i += 2) {
      const offset = r.d[i] as number;
      if (loaded[map.ids[offset]]) {
        strings[offset] = r.d[i + 1] as string;
      }
    }
  }

  const dir = d.script === defaultScript ? language : `${language}-${d.script}`;
  const bundle = stringBundle(
    tagCompact(tag),
    tag,
    strings as string[],
    [],
    undefined,
    store.spellout[language] || {},
  );
  (bundle as any).missing = (offset: number): string =>
    missingSection(dir, map.names[map.ids[offset]]);
  return bundle;
};

const OFFSETS = new WeakMap<SectionMap, number[][]>();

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

export { buildSectionMap };
