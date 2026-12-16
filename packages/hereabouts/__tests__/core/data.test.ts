// An application that imports only the sections of the locale data it uses, the way Lite Invoice
// does: four languages' core data, currency, region and language names, three regions, and the
// English duration units and relative dates.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { dataFile } from '../../scripts/locale-data';
import { config } from '../../src/config';
import { type CLDROptions, cldrFramework } from '../../src/core';

const app = (options: CLDROptions = { localeFallback: 'silent' }) =>
  cldrFramework(
    {
      ...options,
      data: [
        ...['en', 'de', 'fr', 'ja'].flatMap((l) => [
          dataFile(l),
          dataFile(`${l}/currency-names`),
          dataFile(`${l}/region-names`),
          dataFile(`${l}/language-names`),
        ]),
        dataFile('en/regions/GB'),
        dataFile('en/regions/IN'),
        dataFile('de/regions/CH'),
        dataFile('en/units-duration'),
        dataFile('en/date-fields'),
        dataFile('sr'),
      ],
    },
    config,
  );

describe('locale data sections', () => {
  test('what Lite Invoice formats works from its sections', () => {
    const fw = app();
    const en = fw.get('en');
    const gb = fw.get('en-GB');
    const india = fw.get('en-IN');
    const ch = fw.get('de-CH');
    const ja = fw.get('ja');

    expect(en.Numbers.formatCurrency('1234.5', 'USD')).toEqual('$1,234.50');
    expect(gb.Numbers.formatCurrency('1234.5', 'GBP')).toEqual('£1,234.50');
    expect(india.Numbers.formatCurrency('1234567.5', 'INR')).toEqual('₹12,34,567.50');
    expect(ch.Numbers.formatCurrency('1234.5', 'CHF')).toEqual("CHF\u00a01'234.50");
    expect(ja.Numbers.formatCurrency('1234', 'JPY')).toEqual('￥1,234');
    expect(en.Numbers.formatCurrency('1234567', 'USD', { style: 'short' })).toEqual('$1.2M');

    const date = en.Calendars.toGregorianDate({ date: Date.UTC(2026, 11, 15, 12), zoneId: 'UTC' });
    expect(en.Calendars.formatDate(date, { skeleton: 'yMMMd' })).toEqual('Dec 15, 2026');
    expect(gb.Calendars.formatDate(date, { skeleton: 'yMMMd' })).toEqual('15 Dec 2026');
    expect(ja.Calendars.formatDate(date, { skeleton: 'yMMMd' })).toEqual('2026年12月15日');
    expect(en.Calendars.formatDate(date, { datetime: 'short' })).toEqual('12/15/26, 12:00\u202fPM');

    expect(en.General.getLanguageDisplayName('fr')).toEqual('French');
    expect(ja.General.getRegionDisplayName('CH')).toEqual('スイス');
    expect(en.Numbers.getCurrencyDisplayName('EUR')).toEqual('Euro');
    expect(en.General.formatList(['a', 'b', 'c'], 'and')).toEqual('a, b, and c');

    expect(en.Units.formatQuantity({ value: 90, unit: 'minute' }, { length: 'narrow' })).toEqual(
      '90m',
    );
    expect(en.Calendars.formatRelativeTimeField(-3, 'day')).toEqual('3 days ago');
  });

  test('a section that was not imported names its import', () => {
    const fw = app();
    const de = fw.get('de');
    expect(() => de.Units.formatQuantity({ value: 3, unit: 'meter' })).toThrowError(
      `Locale data section "units-length" is not loaded for de: import '@billie-coop/hereabouts/data/de/units-length'`,
    );
    expect(() => de.Calendars.formatRelativeTimeField(-3, 'day')).toThrowError(
      /data\/de\/date-fields/,
    );
    expect(() => de.General.getScriptDisplayName('Latn')).toThrowError(/data\/de\/script-names/);
  });

  test('a region that was not imported falls back to the default region', () => {
    // en-AU isn't imported: dates come out as in en-US (15/12/2026 in en-AU).
    const fw = app();
    const au = fw.get('en-AU');
    const date = au.Calendars.toGregorianDate({ date: Date.UTC(2026, 11, 15, 12), zoneId: 'UTC' });
    expect(au.Calendars.formatDate(date, { skeleton: 'yMd' })).toEqual('12/15/2026');
    expect(fw.get('en-GB').Calendars.formatDate(date, { skeleton: 'yMd' })).toEqual('15/12/2026');
  });
});

describe('localeFallback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const AU =
    "Locale data for en-Latn-AU is not loaded, so en-Latn-US is used: import '@billie-coop/hereabouts/data/en/regions/AU'";
  const SR_LATN =
    "Locale data for sr-Latn-RS is not loaded, so sr-Cyrl-RS is used: import '@billie-coop/hereabouts/data/sr-Latn'";

  test('warns by default, once per locale, naming the import', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fw = app({});
    expect(fw.get('en-AU').Numbers.formatDecimal('1234.5')).toEqual('1,234.5');
    fw.get('en-AU');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(AU);
    fw.get('sr-Latn');
    expect(warn).toHaveBeenLastCalledWith(SR_LATN);
  });

  test("'throw' throws, naming the import", () => {
    const fw = app({ localeFallback: 'throw' });
    expect(() => fw.get('en-AU')).toThrowError(AU);
    expect(() => fw.get('sr-Latn')).toThrowError(SR_LATN);
    expect(fw.get('en-GB').Numbers.formatDecimal('1234.5')).toEqual('1,234.5');
  });

  test("'silent' falls back quietly", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fw = app({ localeFallback: 'silent' });
    expect(fw.get('en-AU').Numbers.formatDecimal('1234.5')).toEqual('1,234.5');
    fw.get('sr-Latn');
    expect(warn).not.toHaveBeenCalled();
  });

  test('regions and scripts CLDR does not have fall back quietly, even with throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fw = app({ localeFallback: 'throw' });
    // CLDR has no fr-US or en-ZZ locale, and no Cyrillic English.
    expect(fw.get('fr-US').Numbers.formatDecimal('1234.5')).toEqual('1\u202f234,5');
    expect(fw.get('en-ZZ').Numbers.formatDecimal('1234.5')).toEqual('1,234.5');
    expect(fw.get('en-Cyrl').Numbers.formatDecimal('1234.5')).toEqual('1,234.5');
    expect(warn).not.toHaveBeenCalled();
  });
});
