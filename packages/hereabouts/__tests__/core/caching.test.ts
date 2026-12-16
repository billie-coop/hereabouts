import { dataFile, dataParts } from '../../scripts/locale-data';
import { config } from '../../src/config';
import {
  addLocaleData,
  createFramework,
  formatDecimal,
  formatMessage,
  loadLocale,
  messageFormatter,
} from '../../src/core';
import { getCLDR } from './_helpers';

const en = () => dataParts('en') || [];

test('loading the same locale again returns the same locale data', () => {
  const fw = createFramework({ data: en() }, config);
  const a = loadLocale(fw, 'en-CA');
  expect(loadLocale(fw, 'en-CA')).toBe(a);
  // Same language, other locales: distinct locale data.
  const b = loadLocale(fw, 'en-GB');
  expect(b).not.toBe(a);
  expect(b.region).toEqual('GB');
  // The id is kept as given.
  const c = loadLocale(fw, 'en_CA');
  expect(c).not.toBe(a);
  expect(c.locale.id).toEqual('en_CA');
  expect(a.locale.id).toEqual('en-CA');
  expect(formatDecimal(a, '1234.5')).toEqual(formatDecimal(c, '1234.5'));
});

test('adding locale data rebuilds locales loaded before', () => {
  const fw = createFramework({ data: [dataFile('en')], localeFallback: 'silent' }, config);
  const a = loadLocale(fw, 'en-GB');
  // Only the core data: en-GB falls back to the default region.
  expect(a.region).toEqual('US');
  addLocaleData(fw, ...en());
  const b = loadLocale(fw, 'en-GB');
  expect(b).not.toBe(a);
  expect(b.region).toEqual('GB');
});

test('the locale cache is bounded', () => {
  const fw = createFramework({ data: en(), localeCacheSize: 2 }, config);
  const a = loadLocale(fw, 'en-US');
  loadLocale(fw, 'en-GB');
  loadLocale(fw, 'en-AU');
  const a2 = loadLocale(fw, 'en-US');
  expect(a2).not.toBe(a);
  expect(a2.strings).toEqual(a.strings);
  expect(a2.locale).toEqual(a.locale);
});

test('the default message formatter is shared per locale', () => {
  const fw = createFramework({ data: en() }, config);
  const l = loadLocale(fw, 'en');
  const f = messageFormatter(l);
  expect(messageFormatter(l)).toBe(f);
  expect(messageFormatter(loadLocale(fw, 'en'))).toBe(f);
  expect(messageFormatter(l, { cacheSize: 10 })).not.toBe(f);
  expect(formatMessage(f, '{n, plural, one {# item} other {# items}}', [], { n: 2 })).toEqual(
    '2 items',
  );
});

test('the convenience object is reused per locale', () => {
  const framework = getCLDR();
  const l = framework.get('en-US');
  expect(framework.get('en-US')).toBe(l);
  expect(framework.get('en-GB')).not.toBe(l);
  expect(l.General.messageFormatter()).toBe(l.General.messageFormatter());
});
