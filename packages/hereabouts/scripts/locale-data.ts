// The locale data the tests, conformance generators and benchmarks use: the modules
// `bun run build:data` writes to data/, loaded the way an app imports them (Node loads the ES
// modules with require).
import * as fs from 'fs';
import { join } from 'path';
import type { DataPart } from '../src/core/resource/data';

const ROOT = join(__dirname, '..', 'data');

const load = (path: string): DataPart => require(path).default;

/** All of a language's locale data (`data/<dir>/all` of each of its scripts), or undefined. */
export const dataParts = (language: string): DataPart[] | undefined => {
  if (!fs.existsSync(join(ROOT, `${language}.js`))) {
    return undefined;
  }
  return fs
    .readdirSync(ROOT)
    .filter((f) => f.endsWith('.js') && (f === `${language}.js` || f.startsWith(`${language}-`)))
    .map((f) => load(join(ROOT, f.slice(0, -3), 'all.js')));
};

/** Every language with locale data. */
export const dataLanguageList = (): string[] =>
  fs
    .readdirSync(ROOT)
    .filter((f) => f.endsWith('.js') && !f.includes('-'))
    .map((f) => f.slice(0, -3));

/** One data module, by its path under data/ without `.js` ('en', 'en/currency-names'). */
export const dataFile = (path: string): DataPart => load(join(ROOT, `${path}.js`));
