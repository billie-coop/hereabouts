import * as fs from 'fs';
import { join } from 'path';
import type * as yargs from 'yargs';
import { buildOrigin, buildSectionMap, type SectionMap } from '../../../../hereabouts/src/core';
import { buildSchema } from '../../../../hereabouts/src/core/internals/schema';
import { NumberSystemsIndex } from '../../../../hereabouts/src/core/schema/schema/numbers';
import DEFAULT_CONFIG from './config.json';
import { buildPacks, type PackArgs } from './pack';
import { getProjectInfo } from './util';

/**
 * Writes the locale data from the resource packs the compiler builds in memory:
 *
 * - `--out`: the modules the npm package ships, imported by apps one section at a time:
 *
 *       data/<dir>.js                core sections, for the language's default region
 *       data/<dir>/<section>.js      one optional section (currency-names, units-duration, ...)
 *       data/<dir>/regions/<R>.js    one region's differences from its CLDR parent
 *       data/<dir>/regions.js        every region
 *       data/<dir>/all.js            all of the above
 *
 *   `<dir>` is the language for its default script ('zh') and language-Script for the others
 *   ('zh-Hant'). Strings are array literals; empty strings are holes.
 *
 * - `--json`: one JSON file per language with all of its data, for the Zig package.
 */
export interface DataArgs extends PackArgs {
  out: string;
  json?: string;
}

const CLDR_ROOT = join(__dirname, '..', '..', '..', '.cldr');

// Region code of a locale's CLDR parent, when the parent is another region of the same
// language and script (en-150 for en-AT); undefined when the parent is the language itself.
type ParentOf = (prefix: string, region: string) => string | undefined;

const parentLocales = (cldrVersion: string): ParentOf => {
  const raw = JSON.parse(
    fs.readFileSync(join(CLDR_ROOT, cldrVersion, 'supplemental', 'parentLocales.json'), 'utf-8'),
  );
  const parents: { [tag: string]: string } = raw.supplemental.parentLocales.parentLocale;
  return (prefix, region) => {
    const p = parents[`${prefix}-${region}`];
    if (p === undefined || !p.startsWith(`${prefix}-`)) {
      return undefined;
    }
    const r = p.slice(prefix.length + 1);
    return r.includes('-') ? undefined : r;
  };
};

// An array literal with holes for empty strings.
const strings = (values: readonly string[]): string => {
  let s = '[';
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v) {
      s += JSON.stringify(v);
    }
    if (i < values.length - 1 || !v) {
      s += ',';
    }
  }
  return `${s}]`;
};

const changes = (delta: [number, string][]): string =>
  `[${delta.map(([o, v]) => `${o},${JSON.stringify(v)}`).join(',')}]`;

interface Layout {
  map: SectionMap;
  offsetsOf: number[][];
  /** Offset of the default numbering system ('latn', 'arab', ...). */
  defaultNumbers: number;
}

const layout = (): Layout => {
  const origin = buildOrigin(JSON.parse(JSON.stringify(DEFAULT_CONFIG)));
  const schema = buildSchema(origin, false);
  const map = buildSectionMap(schema);
  const offsetsOf: number[][] = map.names.map(() => []);
  for (let i = 0; i < map.ids.length; i++) {
    offsetsOf[map.ids[i]].push(i);
  }
  const defaultNumbers =
    (schema.Numbers.numberSystems as any).offset + NumberSystemsIndex.index.default;
  return { map, offsetsOf, defaultNumbers };
};

interface ScriptData {
  script: string;
  defaultRegion: string;
  /** Full strings of every region; the default region's are the base. */
  full: { [region: string]: string[] };
}

// Decode a pack script's regions into full string tables.
const decode = (raw: any, size: number): ScriptData => {
  const base: string[] = raw.strings.split('_');
  const exceptions: string[] = raw.exceptions.split('_');
  while (base.length < size) {
    base.push('');
  }
  const full: { [region: string]: string[] } = {};
  for (const region of Object.keys(raw.regions)) {
    const nums: number[] = raw.regions[region]
      ? raw.regions[region].split(' ').map((n: string) => parseInt(n, 36))
      : [];
    const values = base.slice();
    for (let i = 0; i < nums.length; i += 2) {
      values[nums[i]] = exceptions[nums[i + 1]] || '';
    }
    full[region] = values;
  }
  return { script: '', defaultRegion: raw.defaultRegion, full };
};

const diff = (from: readonly string[], to: readonly string[]): [number, string][] => {
  const out: [number, string][] = [];
  for (let i = 0; i < to.length; i++) {
    if (to[i] !== from[i]) {
      out.push([i, to[i]]);
    }
  }
  return out;
};

const writeModules = (
  out: string,
  dir: string,
  language: string,
  d: ScriptData,
  { map, offsetsOf, defaultNumbers }: Layout,
  parentOf: ParentOf,
  allScripts: readonly string[],
) => {
  const base = d.full[d.defaultRegion];
  const head = `language:${JSON.stringify(language)},script:${JSON.stringify(d.script)}`;
  const section = (id: number): string => strings(offsetsOf[id].map((o) => base[o]));

  // The language's default numbering systems (arab for ar, latn for most) go in core.
  const systems = new Set<string>();
  for (const region of Object.keys(d.full)) {
    systems.add(d.full[region][defaultNumbers]);
  }
  const core = [`core:${section(0)}`];
  for (const sys of [...systems].sort()) {
    const id = map.names.indexOf(`numbers-${sys}`);
    if (id !== -1) {
      core.push(`${JSON.stringify(`numbers-${sys}`)}:${section(id)}`);
    }
  }
  // The core data also names every script and region CLDR has, so the runtime can tell a
  // region or script that wasn't imported from one that doesn't exist.
  const regionList = Object.keys(d.full)
    .filter((r) => r !== d.defaultRegion)
    .sort()
    .join(' ');
  const lists = `scripts:${JSON.stringify(allScripts.join(' '))},regions:${JSON.stringify(regionList)}`;
  fs.writeFileSync(
    join(out, `${dir}.js`),
    `export default {${head},defaultRegion:${JSON.stringify(d.defaultRegion)},${lists},sections:{${core.join(',')}}};\n`,
  );

  fs.mkdirSync(join(out, dir, 'regions'), { recursive: true });
  const sections: string[] = [];
  for (let id = 1; id < map.names.length; id++) {
    const name = map.names[id];
    if (name.startsWith('numbers-') && systems.has(name.slice(8))) {
      continue;
    }
    sections.push(name);
    fs.writeFileSync(
      join(out, dir, `${name}.js`),
      `export default {${head},sections:{${JSON.stringify(name)}:${section(id)}}};\n`,
    );
  }

  const regions = Object.keys(d.full)
    .filter((r) => r !== d.defaultRegion)
    .sort();
  for (const r of regions) {
    const p = parentOf(dir, r);
    const parent = p && p !== d.defaultRegion && d.full[p] ? p : undefined;
    const delta = diff(parent ? d.full[parent] : base, d.full[r]);
    const imp = parent ? `import parent from './${parent}.js';\n` : '';
    fs.writeFileSync(
      join(out, dir, 'regions', `${r}.js`),
      `${imp}export default {${head},region:${JSON.stringify(r)},parent:${parent ? 'parent' : 'null'},changes:${changes(delta)}};\n`,
    );
  }
  const imports = regions.map((r, i) => `import r${i} from './regions/${r}.js';\n`).join('');
  fs.writeFileSync(
    join(out, dir, 'regions.js'),
    `${imports}export default [${regions.map((_, i) => `r${i}`).join(',')}];\n`,
  );

  const all = [`../${dir}.js`, ...sections.map((name) => `./${name}.js`), './regions.js'];
  fs.writeFileSync(
    join(out, dir, 'all.js'),
    `${all.map((path, i) => `import p${i} from '${path}';\n`).join('')}export default [${all.map((_, i) => `p${i}`).join(',')}];\n`,
  );
};

// One language's data for the Zig package: the default region's full strings per script, and
// every other region as offsets and values that differ from its parent ('' for the base).
const languageJson = (pack: any, scripts: ScriptData[], parentOf: ParentOf): string => {
  const out: any = {
    version: pack.version,
    cldr: pack.cldr,
    checksum: pack.checksum,
    language: pack.language,
    defaultTag: pack.defaultTag,
    scripts: {},
  };
  const defaultScript = pack.defaultTag.split('-')[1];
  for (const d of scripts) {
    const dir = d.script === defaultScript ? pack.language : `${pack.language}-${d.script}`;
    const base = d.full[d.defaultRegion];
    const regions: any = {};
    for (const r of Object.keys(d.full).sort()) {
      if (r === d.defaultRegion) {
        continue;
      }
      const p = parentOf(dir, r);
      const parent = p && p !== d.defaultRegion && d.full[p] ? p : '';
      const delta = diff(parent ? d.full[parent] : base, d.full[r]);
      regions[r] = { parent, offsets: delta.map((x) => x[0]), values: delta.map((x) => x[1]) };
    }
    out.scripts[d.script] = { defaultRegion: d.defaultRegion, strings: base, regions };
  }
  return JSON.stringify(out);
};

const PACKAGE_JSON = '{ "type": "module", "sideEffects": false }\n';

// Types for every module under data/, for importers that are ES modules (data.d.ts) and for
// CommonJS ones (data.d.cts: `require()` of an ES module returns its namespace, so its
// `default` is the part).
const TYPES = `// Every module under data/ exports one part of the locale data, or an array of parts.
import type { DataPart } from '../dist/types/index.js';
declare const data: DataPart;
export default data;
`;

export const runData = (argv: yargs.ArgumentsCamelCase<DataArgs>) => {
  const pkg = getProjectInfo();
  const parentOf = parentLocales(pkg.cldrVersion);
  const l = layout();
  const size = l.map.ids.length;

  if (!argv.lang) {
    fs.rmSync(argv.out, { recursive: true, force: true });
  }
  fs.mkdirSync(argv.out, { recursive: true });
  fs.writeFileSync(join(argv.out, 'package.json'), PACKAGE_JSON);
  fs.writeFileSync(join(argv.out, 'data.d.ts'), TYPES);
  fs.writeFileSync(join(argv.out, 'data.d.cts'), TYPES);
  if (argv.json) {
    fs.mkdirSync(argv.json, { recursive: true });
  }

  buildPacks(argv, (language, raw) => {
    const pack = JSON.parse(raw);
    const defaultScript = pack.defaultTag.split('-')[1];
    const scripts: ScriptData[] = [];
    const allScripts = Object.keys(pack.scripts).sort();
    for (const script of Object.keys(pack.scripts)) {
      const d = decode(pack.scripts[script], size);
      d.script = script;
      scripts.push(d);
      const dir = script === defaultScript ? language : `${language}-${script}`;
      console.warn(`writing:     ${join(argv.out, dir)}`);
      writeModules(argv.out, dir, language, d, l, parentOf, allScripts);
    }
    if (argv.json) {
      fs.writeFileSync(join(argv.json, `${language}.json`), languageJson(pack, scripts, parentOf));
    }
  }).catch((e) => {
    console.log(e);
    process.exit(1);
  });
};
