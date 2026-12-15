export * from './exports';

import { config } from './config';
import {
  type CLDRFramework,
  type CLDROptions,
  cldrFramework as coreCLDRFramework,
  createFramework as coreCreateFramework,
  type Framework,
} from './core';

// The locale data shipped with this package (data/) is built with `config`.

/**
 * Create a framework for loading locale data imported from `@billie-coop/hereabouts/data/...`.
 *
 * @public
 */
export const createFramework = (options: CLDROptions): Framework =>
  coreCreateFramework(options, config);

/**
 * Create the convenience loader (`framework.get('en').Numbers.formatDecimal(...)`) for locale
 * data imported from `@billie-coop/hereabouts/data/...`.
 *
 * @public
 */
export const cldrFramework = (options: CLDROptions): CLDRFramework =>
  coreCLDRFramework(options, config);

export { config };
