import * as fs from 'fs';
import { join } from 'path';
import { buildOrigin } from '../../../../hereabouts/src/core';
import { buildSchema } from '../../../../hereabouts/src/core/internals/schema';
import { buildSectionMap } from '../../../../hereabouts/src/core/resource/sections';
import { NumberSystemsIndex } from '../../../../hereabouts/src/core/schema/schema/numbers';
import * as CONFIG from './config.json';

const PARENTS: { [tag: string]: string } = JSON.parse(
  fs.readFileSync(
    join(__dirname, '../../../.cldr/49.0.0/supplemental/parentLocales.json'),
    'utf-8',
  ),
).supplemental.parentLocales.parentLocale;

/**
 * BC-1703 prototype: split the per-language resource packs into per-section data modules.
 *
 *   data/<dir>/index.js        core + the language's default number systems, for the default region
 *   data/<dir>/<section>.js    one optional section (currency-names, units-duration, ...)
 *   data/<dir>/spellout.js     spellout rules
 *   data/<dir>/regions/<R>.js  one region's differences from its parent (imports the parent)
 *   data/<dir>/regions/index.js every region
 *
 * <dir> is the language for its default script ('zh') and language-Script for the others
 * ('zh-Hant'). Strings are array literals; empty strings are holes.
 */

const lit = (values: string[]): string => {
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

const deltaLit = (delta: [number, string][]): string =>
  `[${delta.map(([o, v]) => `${o},${JSON.stringify(v)}`).join(',')}]`;

export const runSplit = (packDir: string, outDir: string) => {
  const origin = buildOrigin(JSON.parse(JSON.stringify(CONFIG)));
  const schema = buildSchema(origin, false);
  const map = buildSectionMap(schema);
  const offsetsOf: number[][] = map.names.map(() => []);
  for (let i = 0; i < map.ids.length; i++) {
    offsetsOf[map.ids[i]].push(i);
  }
  const defaultIndex =
    (schema.Numbers.numberSystems as any).offset + NumberSystemsIndex.index.default;

  fs.rmSync(outDir, { recursive: true, force: true });
  const files = fs.readdirSync(packDir).filter((f) => f.endsWith('.json') && f !== 'resource.json');
  for (const file of files) {
    const pack = JSON.parse(fs.readFileSync(join(packDir, file), 'utf-8'));
    const language: string = pack.language;
    const defaultScript = pack.defaultTag.split('-')[1];

    for (const script of Object.keys(pack.scripts)) {
      const raw = pack.scripts[script];
      const strings: string[] = raw.strings.split('_');
      const exceptions: string[] = raw.exceptions.split('_');
      if (strings.length > map.ids.length) {
        throw new Error(
          `${file} ${script}: ${strings.length} strings, schema has ${map.ids.length}`,
        );
      }
      const dir = join(outDir, script === defaultScript ? language : `${language}-${script}`);
      fs.mkdirSync(join(dir, 'regions'), { recursive: true });
      const head = `l:${JSON.stringify(language)},s:${JSON.stringify(script)}`;

      // Every region's full string table: the pack's base plus the region's exceptions.
      const size = map.ids.length;
      const full: { [region: string]: string[] } = {};
      for (const region of Object.keys(raw.regions)) {
        const nums = raw.regions[region]
          ? raw.regions[region].split(' ').map((n: string) => parseInt(n, 36))
          : [];
        const values = strings.slice();
        while (values.length < size) {
          values.push('');
        }
        for (let i = 0; i < nums.length; i += 2) {
          values[nums[i]] = exceptions[nums[i + 1]] || '';
        }
        full[region] = values;
      }
      const def: string = raw.defaultRegion;
      const base = full[def];
      const systems = new Set<string>();
      for (const region of Object.keys(full)) {
        systems.add(full[region][defaultIndex]);
      }

      const section = (id: number): string => lit(offsetsOf[id].map((o) => base[o]));
      const coreParts = [`core:${section(0)}`];
      for (const sys of systems) {
        const id = map.names.indexOf(`numbers-${sys}`);
        if (id !== -1) {
          coreParts.push(`${JSON.stringify(`numbers-${sys}`)}:${section(id)}`);
        }
      }
      fs.writeFileSync(
        join(dir, 'index.js'),
        `export default {${head},r:${JSON.stringify(def)},sections:{${coreParts.join(',')}}};\n`,
      );

      for (let id = 1; id < map.names.length; id++) {
        const name = map.names[id];
        if (name.startsWith('numbers-') && systems.has(name.slice(8))) {
          continue;
        }
        fs.writeFileSync(
          join(dir, `${name}.js`),
          `export default {${head},sections:{${JSON.stringify(name)}:${section(id)}}};\n`,
        );
      }

      // Each region is stored as its differences from its CLDR parent locale (en-AT from
      // en-150, en-150 from en-001), or from the default region when the parent is the language.
      const prefix = script === defaultScript ? language : `${language}-${script}`;
      const parentOf = (region: string): string | undefined => {
        const p: string | undefined = PARENTS[`${prefix}-${region}`];
        const r = p ? p.split('-').pop() : undefined;
        return r && r !== region && full[r] && p!.startsWith(`${language}-`) ? r : undefined;
      };
      const regions = Object.keys(full).filter((r) => r !== def);
      for (const r of regions) {
        const parent = parentOf(r);
        const from = parent && parent !== def ? full[parent] : base;
        const delta: [number, string][] = [];
        for (let i = 0; i < size; i++) {
          if (full[r][i] !== from[i]) {
            delta.push([i, full[r][i]]);
          }
        }
        const imp = parent && parent !== def ? `import parent from './${parent}.js';\n` : '';
        fs.writeFileSync(
          join(dir, 'regions', `${r}.js`),
          `${imp}export default {${head},r:${JSON.stringify(r)},parent:${imp ? 'parent' : 'null'},d:${deltaLit(delta)}};\n`,
        );
      }
      const imports = regions.map((r, i) => `import r${i} from './${r}.js';`).join('\n');
      fs.writeFileSync(
        join(dir, 'regions', 'index.js'),
        `${imports}\nexport default [${regions.map((_, i) => `r${i}`).join(',')}];\n`,
      );

      if (
        script === defaultScript &&
        pack.spellout &&
        Object.keys(pack.spellout.locales || {}).length
      ) {
        fs.writeFileSync(
          join(dir, 'spellout.js'),
          `export default {l:${JSON.stringify(language)},spellout:${JSON.stringify(pack.spellout)}};\n`,
        );
      }
    }
  }
  console.log(`sections: ${map.names.length}, offsets: ${map.ids.length}`);
};

if (require.main === module) {
  runSplit(process.argv[2], process.argv[3]);
}
