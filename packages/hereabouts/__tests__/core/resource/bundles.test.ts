import { type Bundle, bundleGet, parseLanguageTag, stringBundle } from '../../../src/core';
import { tagCompact } from '../../../src/language-tag';
import { languageBundle } from '../_helpers';

test('bundle loading', () => {
  let b: Bundle;

  b = languageBundle('en-u-nu-hant-ca-buddhist');
  expect(b.id).toEqual('en-Latn-US-u-ca-buddhist-nu-hant');
  expect(tagCompact(b.tag)).toEqual('en-Latn-US-u-ca-buddhist-nu-hant');
  expect(b.language).toEqual('en');
  expect(b.region).toEqual('US');
  expect(b.languageScript).toEqual('en-Latn');
  expect(b.languageRegion).toEqual('en-US');
  expect(b.calendarSystem).toEqual('buddhist');
  expect(b.numberSystem).toEqual('hant');
});

test('bundle unicode extension defaulting', () => {
  let b: Bundle;

  b = languageBundle('en-u-co-foo');
  expect(b.numberSystem).toEqual('default');
  expect(b.calendarSystem).toEqual('');
});

test('bundle strings', () => {
  const tag = parseLanguageTag('en-XX');
  const b = stringBundle('en-XX', tag, ['A', '', undefined]);
  expect(bundleGet(b, 0)).toEqual('A');
  expect(bundleGet(b, 1)).toEqual('');
  expect(bundleGet(b, 2)).toEqual('');
  expect(bundleGet(b, 3)).toEqual('');
});

test('bundle missing section', () => {
  const tag = parseLanguageTag('en-XX');
  const b = stringBundle('en-XX', tag, ['A', '', undefined], (offset) => {
    throw new Error(`missing ${offset}`);
  });
  expect(bundleGet(b, 0)).toEqual('A');
  expect(bundleGet(b, 1)).toEqual('');
  expect(() => bundleGet(b, 2)).toThrow('missing 2');
});
