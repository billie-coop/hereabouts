import * as fs from 'fs';
import { join } from 'path';
import { config as defaultconfig } from '../../../src/config';
import { type CLDRFramework, type CLDROptions, cldrFramework } from '../../../src/core';
import { DATA_MODE, dataParts } from '../../_data';

const packPath = (language: string) =>
  join(__dirname, '..', '..', '..', 'packs', `${language}.json`);

export const loader = (language: string): any =>
  (DATA_MODE && dataParts(language)) || fs.readFileSync(packPath(language)).toString('utf-8');

export const asyncLoader = (language: string): Promise<any> => {
  const parts = DATA_MODE ? dataParts(language) : undefined;
  if (parts) {
    return Promise.resolve(parts);
  }
  const path = packPath(language);
  return new Promise<any>((resolve, reject) =>
    fs.readFile(path, {}, (err, data) =>
      err ? reject(String(err)) : resolve(data.toString('utf-8')),
    ),
  );
};

const defaultOptions: CLDROptions = {
  config: defaultconfig,
  debug: true,
  loader,
  asyncLoader,
  packCacheSize: 3,
  patternCacheSize: 50,
};

export const getCLDR = (options: CLDROptions = defaultOptions): CLDRFramework => {
  const merged = Object.assign({}, defaultOptions, options);
  return cldrFramework(merged);
};
