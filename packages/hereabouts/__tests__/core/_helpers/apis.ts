import type { LocaleData } from "../../../src/core";
import { VERSION as _VERSION } from "../../../src/core/utils/version";
import { languageBundle } from "./bundle";

export const VERSION = _VERSION;

// The 1.x helpers built a separate API object per area; with the function API they all return
// the locale data that the functions take as their first argument.
export const calendarsApi = (tag: string): LocaleData => languageBundle(tag);

export const generalApi = (tag: string): LocaleData => languageBundle(tag);

export const numbersApi = (tag: string): LocaleData => languageBundle(tag);

export const unitsApi = (tag: string): LocaleData => languageBundle(tag);
