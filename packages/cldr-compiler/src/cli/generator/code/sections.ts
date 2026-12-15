import * as fs from 'fs';
import { join } from 'path';
import { availableLocales } from '../../../../../hereabouts/src/core';
import { tagLanguage } from '../../../../../hereabouts/src/language-tag';
import CONFIG from '../../compiler/config.json';
import { Code, HEADER, lineWrap } from './util';

const ROOT = join(__dirname, '..', '..', '..', '..');

/**
 * Language codes whose display names CLDR requires at modern coverage or below, from the
 * tech-preview path coverage data (`pathCoverage/root.txt`, path
 * `//ldml/localeDisplayNames/languages/language[@type]`).
 */
const modernLanguages = (): string[] => {
  const { cldrversion } = JSON.parse(fs.readFileSync(join(ROOT, 'package.json'), 'utf-8'));
  const text = fs.readFileSync(
    join(ROOT, '.cldr', cldrversion, 'pathCoverage', 'root.txt'),
    'utf-8',
  );
  const vars: { [name: string]: string[] } = {};
  for (const m of text.matchAll(/^(%\w+)=(.*)$/gm)) {
    vars[m[1]] = m[2].split(',');
  }
  const start = text.indexOf('path=//ldml/localeDisplayNames/languages/language[@type]\n');
  if (start === -1) {
    throw new Error('pathCoverage/root.txt: no rule for language display names');
  }
  const block = text.slice(start).split(/\n\n/)[0];
  const out: string[] = [];
  let attr: string[] = [];
  for (const line of block.split('\n')) {
    const a = /^\s*attr0=(.*)$/.exec(line);
    if (a) {
      attr = a[1].split(',').flatMap((v) => vars[v] || [v]);
      continue;
    }
    const l = /^\s*level=(\w+)$/.exec(line);
    if (l && ['core', 'basic', 'moderate', 'modern'].includes(l[1])) {
      out.push(...attr.map((v) => v.replace(/_/g, '-')));
    }
  }
  return out;
};

/**
 * The tables that split locale data into sections (`src/core/resource/sections.ts`): each unit's
 * CLDR category, and the languages whose names go in `language-names` rather than
 * `language-names-rare`.
 */
export const getSections = (data: any): Code[] => {
  const config = CONFIG as any;

  const categories: { [unit: string]: string } = {};
  for (const id of data.units as string[]) {
    const i = id.indexOf('-');
    const category = id.substring(0, i);
    let unit = id.substring(i + 1);
    if (category === 'temperature' && unit === 'generic') {
      unit = category;
    }
    categories[unit] = category;
  }
  const units: string[] = config['unit-id'];
  for (const u of units) {
    if (!categories[u]) {
      throw new Error(`no CLDR category for unit '${u}'`);
    }
  }

  const known = new Set<string>(config['language-id']);
  const common = new Set<string>(modernLanguages().filter((l) => known.has(l)));
  // Every language with locale data, so an app can always name the languages it formats in.
  for (const id of availableLocales()) {
    const language = tagLanguage(id.tag);
    if (known.has(language)) {
      common.add(language);
    }
  }

  let code = HEADER;
  code += '/** CLDR category of each unit in the schema config (`duration`, `length`, ...). */\n';
  code += 'export const UNIT_CATEGORIES: { readonly [unit: string]: string } = {\n';
  for (const u of units) {
    code += `  '${u}': '${categories[u]}',\n`;
  }
  code += '};\n\n';
  code += '/**\n';
  code +=
    ' * Languages whose display names are in `language-names`: those CLDR requires at modern\n';
  code += ' * coverage or below, plus every language with locale data. The rest are in\n';
  code += ' * `language-names-rare`.\n';
  code += ' */\n';
  const list = [...common].sort().map((l) => `'${l}'`);
  code += `export const COMMON_LANGUAGES: readonly string[] = [${lineWrap(80, ', ', list)}];\n`;

  return [Code.core(['resource', 'autogen.sections.ts'], code)];
};
