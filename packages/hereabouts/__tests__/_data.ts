// BC-1703 prototype: with HEREABOUTS_DATA=1 the test helpers build every locale from the split
// locale data in `data/` (written by cldr-compiler's split.ts) instead of the resource packs.
import * as fs from 'fs';
import { join } from 'path';
import type { DataPart } from '../src/core/resource/data';

export const DATA_MODE = process.env.HEREABOUTS_DATA === '1';

const ROOT = join(__dirname, '..', 'data');
const modules = new Map<string, any>();

// Evaluate one of the generated data modules: `import x from './y.js';` lines, then
// `export default <expression>;`.
const evaluate = (path: string): any => {
  let value = modules.get(path);
  if (value !== undefined) {
    return value;
  }
  const text = fs.readFileSync(path, 'utf-8');
  const names: string[] = [];
  const args: any[] = [];
  const body = text.replace(/import (\w+) from '([^']+)';\n?/g, (_m, name: string, rel: string) => {
    names.push(name);
    args.push(evaluate(join(path, '..', rel)));
    return '';
  });
  const expr = body.replace(/^\s*export default /, '').replace(/;\s*$/, '');
  value = new Function(...names, `return (${expr});`)(...args);
  modules.set(path, value);
  return value;
};

/** Every data part of a language (all its scripts, sections and regions), or undefined. */
export const dataParts = (language: string): DataPart[] | undefined => {
  const dirs = fs.existsSync(ROOT)
    ? fs.readdirSync(ROOT).filter((d) => d === language || d.startsWith(`${language}-`))
    : [];
  if (!dirs.includes(language)) {
    return undefined;
  }
  const parts: DataPart[] = [];
  // The default script first: it sets the language's default script.
  for (const dir of [language, ...dirs.filter((d) => d !== language)]) {
    for (const f of fs.readdirSync(join(ROOT, dir))) {
      if (f.endsWith('.js')) {
        parts.push(evaluate(join(ROOT, dir, f)));
      }
    }
    parts.push(evaluate(join(ROOT, dir, 'regions', 'index.js')));
  }
  return parts;
};

/** One generated data module, by its path under `data/` without `.js` ('en/currency-names'). */
export const dataFile = (path: string): DataPart => evaluate(join(ROOT, `${path}.js`));
