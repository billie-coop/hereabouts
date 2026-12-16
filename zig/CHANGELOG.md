# Changelog

The Zig package's releases, tagged `zig-v<version>`; the `v<version>` tags and the root
[CHANGELOG.md](../CHANGELOG.md) are the npm package's. Releases after 0.2.0 are cut by
[charlotte](https://github.com/billie-coop/charlotte), which writes each one's section from the
change files in `.charlotte/changes`.

## 0.4.0 (2026-12-16)

- Breaking: loadPack reads the new per-language locale data JSON (the npm package's locale-json/<language>.json, and zig/packs/en.json), which stores each region as its changes from its CLDR parent. The old resource packs no longer load.

## 0.3.1 (2026-12-16)

- Time zone names (patterns z to zzzz) follow CLDR's standard and daylight offsets where CLDR gives them, not tzdb's isdst flag. America/Vancouver, Edmonton, Winnipeg and Inuvik, on daylight time all year from 2026-11-01, format as "Pacific Daylight Time" (PDT), "Mountain Daylight Time" (MDT) and "Central Daylight Time" (CDT), where they said "Pacific Standard Time" and so on at the daylight offset. America/Coyhaique and America/Punta_Arenas say "Chile Summer Time" (was "Chile Standard Time"); Europe/Dublin's winter is "Greenwich Mean Time" and its summer "Irish Standard Time" (they were swapped), and so were Africa/Windhoek's names from 1994 to 2017. Offsets and the date's daylight saving flag are unchanged.

## 0.3.0 (2026-12-12)

- Moves to CLDR 49.0.0 (from 48.2.0), in step with the npm package: regenerated schema, zone, locale, plural, currency and unit data, and the en pack. Date skeleton matching now picks CLDR 49's two-digit-year skeletons (`yy`, "’18") only when a two-digit year is asked for, so `yyyy` still gives "2018".
- Messages format numbers and dates. A locale's message formatter (`messageFormatter`, `createMessageFormatter` in `core.general`) now knows `{n, number}` (also `integer` and `percent`), `{d, date}` and `{d, time}` (`short`, `medium`, `long`, `full`; epoch milliseconds or a `DateInput` object), and `#` in a plural uses the locale's grouping and digits. A format with no formatter used to print nothing; formatting now fails with `error.UnknownFormat`, and `checkCatalogs` reports it as a `.format` problem. A formatter named `number` also formats `#`.
- `decimal.multiply` is exact: with an empty MathContext it returns the full product, where it rounded to 28 significant digits. A context with a `precision` or `scale` still rounds. Rational arithmetic is exact through it too, and unit conversions without a context keep the exact product. Pass `.{ .precision = 28 }` for the old result.
- Rational `add`, `subtract`, `multiply` and `divide` reduce their results to lowest terms (1/3 + 1/6 is 1 / 2, not 9 / 18). Values don't change, but the numerator and denominator do.
- Message formatters use ICU's apostrophe rules by default (`double_optional`), as translators already did: `Here's {name}` formats as `Here's Ann`. Pass `.apostrophe_mode = .double_required` for cldr-engine 1.x's rules. A quoted `'#'` inside a plural now prints `#`.
- Time zones keep daylight saving time after 2037, as in the npm package: each zone's rule for later years is in the data (an optional eighth field in the packed form, `Zone.rule` in the decoded one) and is applied after the last transition.
- Cash amounts use the currency's cash digits even without a cash rounding increment: SEK with `.cash = true` formats 1234.56 as `SEK 1,235`, where it gave `SEK 1,234.56`. This affects the 13 currencies whose cash amounts have no minor units in CLDR (AMD, CRC, CZK, GYD, MNT, MUR, NOK, PKR, RSD, SEK, TWD, TZS, UZS).
- Unit conversion uses exact factors: cubic inches and feet, pound-force-feet, inches and millimeters of mercury and troy ounces had rounded factors, and 1 cubic meter converted to 1,000,000,000 cm³ (now 1,000,000).
- A zero sum or difference has the sign IEEE 754 gives it: `-1 + 1` and `0 - 0` are `0`, not `-0`; only `-0 + -0` stays `-0`.
- `decimal.divide` with a `scale` keeps every digit when the dividend has a positive exponent (1e12 / 512 at scale 0 is 1953125000, not 1953000000).

## 0.2.0 (2026-11-28)

- Needs Zig 0.17.1. Same API and results; the sources are ported to 0.17's language and
  standard library. Use `zig-v0.1.2` with Zig 0.16.

## 0.1.2 (2026-11-28)

- The last version for Zig 0.16. No code changes. Zig package versions are tagged
  `zig-v<version>`; the `v<version>` tags are the npm package's.
