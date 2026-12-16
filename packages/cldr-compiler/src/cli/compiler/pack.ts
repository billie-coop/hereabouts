import type * as yargs from 'yargs';
import { buildOrigin, checksumIndices } from '../../../../hereabouts/src/core';
import { getMain } from '../../cldr';
import { RBNFCollector } from '../../rbnf';
import { type Encoder, EncoderMachine } from '../../resource/machine';
import { ResourcePack } from '../../resource/pack';
import { Downloader } from '../downloader/downloader';

import DEFAULT_CONFIG from './config.json';
import { applyFixes } from './fixes';
import { applyPatch, loadPatch, type PatchFile } from './patch';
import { buildLocaleMap, checkLanguages, getProjectInfo, type ProjectInfo } from './util';

/**
 * Encodes fields into a resource pack and returns the offset
 * to the field. Undefined fields get encoded as ''.
 */
export class PackEncoder implements Encoder {
  private _distinct: { [x: string]: number } = {};
  private _count: number = 0;
  private _size: number = 0;

  constructor(private pack: ResourcePack) {}

  encode(field: string | undefined): number {
    this._count++;
    if (field !== undefined) {
      const c = this._distinct[field] || 0;
      this._distinct[field] = c + 1;
      this._size += field.length;
    }
    return this.pack.add(field === undefined ? '' : field);
  }

  count(): number {
    return this._count;
  }

  size(): number {
    return this._size;
  }

  distinct(): number {
    return Object.keys(this._distinct).length;
  }
}

export interface PackArgs {
  lang?: string;
  patch?: string;
  verbose: boolean;
}

/**
 * Build the resource pack of every language (or of `argv.lang`) and pass each one's JSON to
 * `onPack`. Downloads the CLDR data first if needed.
 */
export const buildPacks = (
  argv: yargs.Arguments<PackArgs>,
  onPack: (language: string, raw: string) => void,
): Promise<void> => {
  const pkg = getProjectInfo();
  const downloader = new Downloader(pkg.cldrVersion);
  return downloader.run().then(() => buildPacksImpl(argv, pkg, onPack));
};

const buildPacksImpl = (
  argv: yargs.Arguments<PackArgs>,
  pkg: ProjectInfo,
  onPack: (language: string, raw: string) => void,
) => {
  const localeMap = buildLocaleMap();
  let langs = Object.keys(localeMap).sort();
  if (argv.lang) {
    langs = checkLanguages(argv.lang.split(','), localeMap);
  }

  const config: any = DEFAULT_CONFIG;

  const patchfiles: PatchFile[] = [];

  // INTERNAL CLDR PATCHES

  patchfiles.push({
    path: 'internal',
    version: 1,
    patches: [
      // Fix 43.1.0 missing ajp name
      {
        locales: 'en*',
        operations: [
          {
            op: 'add',
            path: '/Names/languages/displayName/none/ajp',
            value: 'South Levantine Arabic',
          },
        ],
      },
    ],
  });

  // We can apply zero or more patch files to the schema before generating
  // resource files.
  if (argv.patch) {
    let fail = false;
    for (const path of argv.patch.split(',')) {
      try {
        const patchfile = loadPatch(path);
        patchfiles.push(patchfile);
      } catch (e) {
        console.warn(`failed to load patch: ${e}`);
        fail = true;
      }
    }
    if (fail) {
      process.exit(1);
    }
  }

  // Configure the schema accessor builder
  const origin = buildOrigin(config);
  const checksum = checksumIndices(pkg.version, origin.indices);

  const rbnf = new RBNFCollector();
  rbnf.load();

  langs.forEach((lang) => {
    console.warn(`processing:  ${lang}`);

    // Get the list of languages that should live together in this bundle.
    const locales = localeMap[lang];

    // Truncate the cldr version to the first 3 components.
    const m = /^(\d+\.\d+\.\d+).*$/.exec(pkg.cldrVersion);
    if (!m) {
      console.error(`Invalid CLDR version string: ${pkg.cldrVersion}`);
      process.exit(1);
    }
    const cldrversion = m[1];

    // Construct a pack that will contain all strings across all regions for this language.
    const pack = new ResourcePack(lang, pkg.version, cldrversion, rbnf);

    const encoder = new PackEncoder(pack);
    const machine = new EncoderMachine(encoder, argv.verbose);

    // Load patches if any. We pattern match the locale selector against each id
    // to determine if the patch applies

    // For each locale, fetch its data from the JSON files and execute an encoder.
    locales.forEach((locale) => {
      if (argv.verbose) {
        console.warn(`   locale: ${locale.id}`);
      }
      pack.push(locale);
      const main = getMain(locale.id);

      // Apply internal fixes first
      applyFixes(locale, main);

      // Apply user patches
      if (patchfiles.length) {
        for (const patch of patchfiles) {
          if (!applyPatch(locale.id, main, patch)) {
            console.warn(`failed to apply patch ${patch.path} to ${locale.id}, aborting`);
            process.exit(1);
          }
        }
      }
      machine.encode(main, origin);
      if (argv.verbose) {
        console.warn('');
      }
    });

    // Pack all strings appended by the encoder.
    onPack(lang, pack.render(checksum));
  });
};
