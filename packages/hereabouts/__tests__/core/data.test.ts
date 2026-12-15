// An application that imports only the sections of the locale data it uses, the way Lite Invoice
// does: four languages' core data, currency, region and language names, three regions, and the
// English duration units and relative dates.
import { describe, expect, test } from 'vitest';
import { dataFile } from '../../scripts/locale-data';
import { config } from '../../src/config';
import { cldrFramework } from '../../src/core';

const app = () =>
  cldrFramework(
    {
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
