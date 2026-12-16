import type { Schema } from '../../types';
import { isDigitsArrow, isFieldArrow, isScopeArrow, isVectorArrow } from '../schema/schema/arrows';
import { COMMON_LANGUAGES, UNIT_CATEGORIES } from './autogen.sections';

/**
 * The sections locale data is split into. Every string offset in the schema belongs to exactly
 * one section; a locale is assembled from the sections an application imports.
 *
 * - `core`: numbers (Latin digits), Gregorian dates, list patterns, currency symbols, time zone
 *   formats, and every vector header.
 * - `date-fields`: relative times ('in 3 days', 'yesterday') and date field names.
 * - `numbers-<system>`: another numbering system's symbols and patterns (`numbers-arab`).
 * - `calendar-<name>`: the Buddhist, Japanese or Persian calendar.
 * - `currency-names`, `currency-plural-names`, `region-names`, `script-names`.
 * - `language-names` (common languages) and `language-names-rare` (the rest).
 * - `time-zone-names`: metazone names and exemplar cities.
 * - `units-<category>`: unit names and patterns for one CLDR unit category (`units-duration`).
 *
 * @public
 */
export type SectionId = string;

/**
 * Section of every string offset in a schema.
 *
 * @public
 */
export interface SectionMap {
  /** Section names, in the order of their ids. */
  readonly names: readonly SectionId[];
  /** Section id of each offset. */
  readonly ids: Uint8Array;
}

const COMMON = /*#__PURE__*/ new Set(COMMON_LANGUAGES);

type Classify = (keys: string[]) => SectionId;

const CORE: Classify = () => 'core';

const byPath = (path: string[]): Classify | SectionId => {
  const [top, second, third] = path;
  switch (top) {
    case 'Names':
      switch (second) {
        case 'languages':
          // keys: alt-key, language-id
          return (keys) => (COMMON.has(keys[1]) ? 'language-names' : 'language-names-rare');
        case 'scripts':
          return 'script-names';
        case 'regions':
          return 'region-names';
      }
      return 'core';
    case 'Numbers':
      return second === 'numberSystem' && third !== 'latn' ? `numbers-${third}` : 'core';
    case 'Currencies':
      switch (second) {
        case 'displayName':
          return 'currency-names';
        case 'pluralName':
          return 'currency-plural-names';
      }
      return 'core';
    case 'Units':
      switch (third) {
        case 'unitPattern':
          // keys: plural-key, unit-id
          return (keys) => `units-${UNIT_CATEGORIES[keys[1]]}`;
        case 'displayName':
        case 'perUnitPattern':
          return (keys) => `units-${UNIT_CATEGORIES[keys[0]]}`;
      }
      return 'core';
    case 'TimeZones':
      return second === 'metaZones' || second === 'exemplarCity' ? 'time-zone-names' : 'core';
    case 'DateFields':
      return 'date-fields';
    case 'Buddhist':
      return 'calendar-buddhist';
    case 'Japanese':
      return 'calendar-japanese';
    case 'Persian':
      return 'calendar-persian';
  }
  return 'core';
};

/**
 * Assign every offset of the schema to its section.
 *
 * @public
 */
export const buildSectionMap = (schema: Schema): SectionMap => {
  const names: SectionId[] = [];
  const index: { [name: string]: number } = {};
  const raw: number[] = [];

  const idOf = (name: SectionId): number => {
    let id = index[name];
    if (id === undefined) {
      id = names.length;
      names.push(name);
      index[name] = id;
    }
    return id;
  };
  idOf('core');

  const set = (offset: number, name: SectionId): void => {
    raw[offset] = idOf(name);
  };

  const walk = (o: any, path: string[]): void => {
    if (isFieldArrow(o)) {
      const c = byPath(path);
      set(o.offset, typeof c === 'string' ? c : 'core');
    } else if (isDigitsArrow(o)) {
      const c = byPath(path);
      const name = typeof c === 'string' ? c : 'core';
      const end = o.offset + o.index.size * o.size2;
      for (let i = o.offset; i < end; i++) {
        set(i, name);
      }
    } else if (isVectorArrow(o)) {
      // The header ('E' when the vector has data) stays in core.
      set(o.offset - 1, 'core');
      const c = byPath(path);
      const classify: Classify = typeof c === 'string' ? (c === 'core' ? CORE : () => c) : c;
      const size = o.keysets.reduce((p, k) => p * k.size, 1);
      for (let i = 0; i < size; i++) {
        const keys: string[] = [];
        for (let d = 0; d < o.len; d++) {
          const ks = o.keysets[d];
          keys.push(ks.keys[Math.floor(i / o.factors[d]) % ks.size]);
        }
        set(o.offset + i, classify(keys));
      }
    } else if (isScopeArrow(o)) {
      for (const k of Object.keys(o.map)) {
        walk(o.map[k], path.concat(k));
      }
    } else if (o && typeof o === 'object') {
      for (const k of Object.keys(o)) {
        walk(o[k], path.concat(k));
      }
    }
  };

  walk(schema, []);
  const ids = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    ids[i] = raw[i] || 0;
  }
  return { names, ids };
};
