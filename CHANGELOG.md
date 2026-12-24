# Changelog

## 0.4.0 (2026-12-24)

- `@billie-coop/hereabouts/datetime` has a local date-time, a day and a time of day with no time zone: `localDateTimeParse('2026-12-15T09:00')`. It has one storable, sortable text (`2026-12-15T09:00:00`), compares, adds hours and minutes across midnight, and converts to and from an instant in a zone with the same rules as `dayAtTime`. Two more additions: `dayNthWeekdayOf` finds the second Tuesday or last Friday of a month or year, and gives undefined when there isn't one; `dayWeekOfYear`, `dayFromWeekOfYear` and `weeksInYear` work with week numbers, ISO 8601's by default or with any first day and minimum days in week 1. Code that only uses days still doesn't include the time zone data.
- A new entry, `@billie-coop/hereabouts/recurrence`, has the rule for something that repeats, as plain data: `{ frequency: 'monthly', byDay: [{ day: 'tu', nthOfPeriod: 2 }] }` is the second Tuesday of every month. The fields are JSCalendar's (RFC 8984). `recurrenceRule` checks a rule and says which field is wrong and why; `recurrenceRuleFromString` and `recurrenceRuleToString` read and write RRULE text, RSCALE and SKIP included, and the same rule always has the same text. For a series with a time zone, the versions that end in `InZone` convert UNTIL to and from UTC; only those add the time zone data to a bundle.
- `@billie-coop/hereabouts/recurrence` finds the dates of a rule. `recurrenceNext` gives the first date after a point, `recurrencePrevious` the last one before it, and `recurrenceBetween` the dates from one point up to another, for a start and a rule: `recurrenceNext({ start: day(2026, 1, 31), rule }, day(2026, 2, 28))`. For a time in a time zone, `recurrenceNextInZone`, `recurrencePreviousInZone` and `recurrenceBetweenInZone` take instants, and give each date as what the clocks show and as an instant; only those add the time zone data to a bundle. Every field of a rule works, and so does moving dates that don't exist (`skip`), in the Gregorian calendar. Dates are worked out as you ask for them, so a series that started years ago is quick, and a rule that can never match ends.
- A recurrence series can have single dates that are cancelled, moved or added, as plain data in `removed`, `moved` and `added`, and the functions in `@billie-coop/hereabouts/recurrence` that find dates take them into account. Each date they give now has an `id`, such as `2026-12-15T09:00:00`: the date the rule gave, before any move. It stays the same when the date moves, so an app can keep a booking, a note or a payment under it.
- `recurrenceSeries({ start: day(2027, 1, 1), rule: { frequency: 'monthly' } })` checks a whole recurrence series, with its rule and its changed dates, and gives the same object back with the right types. `isRecurrenceSeries` does the same for a series read from stored JSON. Neither looks up a zone's name, which takes the time zone data: the functions that end in `InZone` do.
- `recurrenceBetweenInZone` also takes days, read in the series' own zone: `{ from: day(2027, 3, 1), before: day(2027, 4, 1) }` is March there.
- `recurrenceBetween` and `recurrenceBetweenInZone` can give a number of dates: `{ from: day(2027, 2, 1), count: 5 }` is the next five. Cancelled dates aren't among them, and moved and added ones are where they are now.
- Changing one date of a recurrence series takes one call, which gives a new series: `recurrenceRemove(meeting, date.id)` cancels it, `recurrenceMove(meeting, date.id, to)` moves it, `recurrenceAdd(meeting, date)` adds one, and `recurrenceRestore(meeting, date.id)` puts it back.

## 0.3.0 (2026-12-16)

- Breaking: locale data is now imported like code, split by language, region and section, instead of loaded from resource packs. Import a language's core data from @billie-coop/hereabouts/data/<language> and pass it to createFramework({ data }) or cldrFramework({ data }); import regions (data/<language>/regions/<region>) and sections (currency-names, region-names, language-names, units-<category>, date-fields, time-zone-names, ...) as needed, or data/<language>/all for everything. A bundler includes only what you import, and a missing section throws an error that names its import. A locale whose region or script wasn't imported uses the language's default; the localeFallback option ('warn', the default, 'throw' or 'silent') says how loudly. addLocaleData (and the convenience object's add) adds data later, for example after a dynamic import(). Removed: packs/, the loader, asyncLoader, loadLocaleAsync, getAsync, the config, skipChecksum, packCacheSize and patternCacheSize options, loadPack, packGet and the Pack types; bundles no longer carry spellout data. The per-language JSON the Zig package reads ships in locale-json/.

## 0.2.1 (2026-12-16)

- Time zone names (patterns z to zzzz) follow CLDR's standard and daylight offsets where CLDR gives them, not tzdb's isdst flag. America/Vancouver, Edmonton, Winnipeg and Inuvik, on daylight time all year from 2026-11-01, format as "Pacific Daylight Time" (PDT), "Mountain Daylight Time" (MDT) and "Central Daylight Time" (CDT), where they said "Pacific Standard Time" and so on at the daylight offset. America/Coyhaique and America/Punta_Arenas say "Chile Summer Time" (was "Chile Standard Time"); Europe/Dublin's winter is "Greenwich Mean Time" and its summer "Irish Standard Time" (they were swapped), and so were Africa/Windhoek's names from 1994 to 2017. Offsets and the date's daylight saving flag are unchanged.

## 0.2.0 (2026-12-12)

- Moves to CLDR 49.0.0 (from 48.2.0); tzdb stays at 2026f, still the latest. Output changes where CLDR's data changed, for example: Europe/London and the other UK zones have their own metazone, British ("British Summer Time" instead of "GMT+01:00"); new two-digit-year skeletons (`yyMMMd` gives "Mar 10, ’18"); exact long-month-with-weekday patterns in more locales (sk, ko, da); Argentina prefers the 24-hour clock; bn-IN defaults to Latin digits; ta-LK abbreviates billions as "B". Locales: ba, nb, rm, shn and ti (and nb-SJ, shn-TH, ti-ER), which CLDR 49 moved below modern coverage, are kept; ht is gone, as CLDR 49 has no data for it, so it falls back to its parent. Types: `CurrencyType` gains XAD and loses CNX; `UnitType` gains dyne, poundal and milliinch; `MetaZoneType` gains British, Irish and Urumqi and loses Almaty, Aqtau, Aqtobe, Guam, Lanka, Macau, North_Mariana and Qyzylorda; 14 language and script ids are added. CLDR 49's ordinal-day skeletons (`ddd`, "Jan 1st") are left out, as the date formatter doesn't support them yet. Resource packs must be rebuilt for this version.
- Messages format numbers and dates. `messageFormatter(locale)` now knows `{n, number}` (also `integer` and `percent`), `{d, date}` and `{d, time}` (`short`, `medium`, `long`, `full`), and `#` in a plural uses the locale's grouping and digits: `1,234 items` where it printed `1234 items`, and `1.0 items` keeps its digits. A format with no formatter, such as `{n, foo}` or `{n, number}` in the standalone `createMessageFormatter` or a translator, used to print an empty string; it now throws "Unknown format 'foo' in a message", and `checkCatalogs` reports it as a `format` problem. A custom formatter named `number` also formats `#`.
- `decimalMultiply` is exact: without a MathContext it returns the full product, where it rounded to 28 significant digits (`1234567890123456789 × 9876543210987654321` gave `…8010000000000` instead of `…8011112635269`). A context with a `precision` or `scale` still rounds. Rational multiplication, addition and subtraction are exact through it too, and unit conversions without a context keep the exact product of the value and the factor. Pass `{ precision: 28 }` for the old result.
- Rational arithmetic reduces its results to lowest terms: `rationalAdd('1/3', '1/6')` gives `1 / 2`, where it gave `9 / 18`. `rationalAdd`, `rationalSubtract`, `rationalMultiply` and `rationalDivide` scale both parts to integers and divide by their greatest common divisor, so long sums stay small and exact. Values don't change, but `rationalToString` and the numerator and denominator do. `rational('9 / 18')` itself is not reduced.
- Messages use ICU's apostrophe rules by default (`double-optional`), as translators already did: `createMessageFormatter`, `messageFormatter(locale)` and `parseMessagePattern` now format `Here's {name}` as `Here's Ann`, where they gave `Heres {name}`. An apostrophe quotes only before a brace (or `#` in a plural), and `''` is one apostrophe. Pass `apostropheMode: 'double-required'` for cldr-engine 1.x's rules. A quoted `'#'` inside a plural now prints `#` instead of the number. The docs no longer claim `l'{item}` works unescaped (ICU prints `l{item}`; write `l''{item}`).
- Typed message placeholders skip quoted text ('{braces}' is no longer a required argument), and arguments are typed by their use instead of any: plural, selectordinal and number arguments take a number or a Decimal, select and plain placeholders a string, number, boolean or Decimal. MessageArgTypes gives a pattern's argument types. A caller that passed a string count, or an object to a plain placeholder, now gets a compile error.
- `decimal()` accepted a sign in the middle of a number and moved it to the front: `'1-2'` parsed as -12. A sign is now only allowed at the start of the number or of its exponent; anywhere else throws `Misplaced sign character at <index>`.
- Time zones keep daylight saving time after 2037. The bundled data lists each zone's transitions only up to 2037, and from 2038 on 108 zones fell back to standard time all year: New York in July 2040 came out at -05:00, so `formatInstant` printed 11:00 instead of 12:00. Each zone's rule for later years (its POSIX TZ string) is now in the data and applied after the last transition, for UTC and wall-clock lookups alike. Custom data from `setTimeZoneData` without the rule works as before.
- Cash amounts use the currency's cash digits even without a cash rounding increment. `formatCurrency(en, '1234.56', 'SEK', { cash: true })` gave `SEK 1,234.56`; it now gives `SEK 1,235`. This affects the 13 currencies whose cash amounts have no minor units in CLDR (AMD, CRC, CZK, GYD, MNT, MUR, NOK, PKR, RSD, SEK, TWD, TZS, UZS). With `cash: true` the amount is now rounded to the cash digits for every currency, before any `minimumFractionDigits` pads it.
- Unit conversion uses exact factors. Cubic inches, cubic feet, pound-force-feet, inches and millimeters of mercury and troy ounces had rounded factors: 1 cubic inch gave `16.38706400000061332323270594` cm³ (now `16.387064`), 1 lbf·ft gave `1.35582` N·m (now `1.3558179483314004`), and the troy ounce used CLDR's rounded 0.03110348 kg (now 480 grains, 31.1034768 g). A millimeter of mercury is CLDR's 133.322387415 Pa, not the torr. 1 cubic meter converted to 1,000,000,000 cm³; it now gives 1,000,000.
- A zero sum or difference has the sign IEEE 754 and the General Decimal Arithmetic spec give it: `-1 + 1`, `1 - 1`, `0 - 0` and `0 + -0` are all `0`, where `-1 + 1` and `0 - 0` gave `-0`. Only `-0 + -0` (and `-0 - 0`) stay `-0`. Multiplication and division already took the sign from both operands. Converting -459.67 °F to kelvin now gives 0, not -0.
- Division with a `scale` keeps every digit when the dividend has a positive exponent: `decimalDivide('1e12', 512, { scale: 0 })` gave `1953000000`; it now gives `1953125000`. Division without a context or with a `precision` was already right.
- Importing decimal functions from the package root costs what importing them from @billie-coop/hereabouts/decimal does, also when the importing file is CommonJS to esbuild (a .js or .ts file in a "type": "commonjs" package): about 3.9 KB gzipped for decimalAdd, down from 8.9 KB. The timezone tables and other top-level values are now free of side effects.

---

_Releases above this line come from charlotte; those below are from before it, as they were._

All notable changes to this project will be documented in this file.

The first entry describes hereabouts relative to cldr-engine 1.16.0. The entries after it are
cldr-engine's (`@phensley/cldr`), kept as history; they used a modified semantic versioning
scheme in which packs must come from the same `major.minor` version as the library.

Releases after 0.1.1 are cut by [charlotte](https://github.com/billie-coop/charlotte), which
writes each one's section from the change files in `.charlotte/changes`. The Zig package's
releases are in [zig/CHANGELOG.md](zig/CHANGELOG.md).

## [0.1.1] 2026-11-03

First release through the release workflow (npm trusted publishing, with provenance). No code
changes; packs built for 0.1.0 still load (same `major.minor`).

### Changed

- README: the status line says the package is published.

## [0.1.0] hereabouts 2026-11-03

hereabouts is a port of [cldr-engine](https://github.com/phensley/cldr-engine) 1.16.0 by
Patrick Hensley, published as one package, `@billie-coop/hereabouts`. Versions restart at
0.1.0: until 1.0, a minor version may change the API, and packs must come from the same
`major.minor`. The full log of the port, with measurements and every deviation from 1.x, is
[notes/functional-rewrite.md](notes/functional-rewrite.md). A migration guide from
`@phensley/cldr` 1.x is still to be written.

Unchanged: CLDR data (48.2.0), the resource pack format (packs hold the same data as
1.16.0's; only their `version` and `checksum` fields differ) and formatting results with the
same tz data (differential runs against 1.16.0 over all 429 locales found no differences).

### Added

- One package, `@billie-coop/hereabouts`, in place of the `@phensley/*` packages. The root
  exports what `@phensley/cldr` exported; subpaths replace the standalone packages:

  | cldr-engine 1.x | hereabouts |
  |---|---|
  | `@phensley/cldr`, `@phensley/cldr-core` | `@billie-coop/hereabouts` |
  | `@phensley/decimal` | `@billie-coop/hereabouts/decimal` |
  | `@phensley/timezone` | `@billie-coop/hereabouts/timezone` |
  | `@phensley/plurals` | `@billie-coop/hereabouts/plurals` |
  | `@phensley/messageformat` | `@billie-coop/hereabouts/messageformat` |
  | `@phensley/language-tag` | `@billie-coop/hereabouts/language-tag` |
  | `@phensley/locale` | `@billie-coop/hereabouts/locale` |
  | `@phensley/locale-matcher` | `@billie-coop/hereabouts/locale-matcher` |
  | `@phensley/unit-converter` | `@billie-coop/hereabouts/unit-converter` |
  | (new) | `@billie-coop/hereabouts/datetime` |
  | `@phensley/cldr/packs/*.json` | `@billie-coop/hereabouts/packs/*.json` |

  Each subpath exports exactly what its package exported. The export map gives Node CommonJS
  and bundlers ES modules (`module` condition); `typesVersions` covers TypeScript's `node`
  resolution.
- `/datetime` (new): `Day` (`{ year, month, day }`), `TimeOfDay`, instants as epoch
  milliseconds, and explicit IANA zones. Day math never touches a zone; `dayAtTime` resolves
  clock changes with Temporal's `disambiguation` option. Locale formatters in the root:
  `formatDay`, `formatDayInterval`, `formatDayRelative`, `formatTimeOfDay`, `formatInstant`,
  `formatInstantRelative` (and `*ToParts`). A date-fns migration table and drop-in helper are in
  `examples/date-fns-migration`.
- App translations in `/messageformat`: `createTranslator`, `translate`,
  `checkCatalogs`, `resolveMessage`, `messageArgNames`, `isMessageKey`, and the `MessageCatalog`
  type. Keys and placeholders are type-checked; catalogs fall back from `pt-PT` to `pt` to the
  source; plural rules follow the catalog the text came from.
- `ApostropheMode` `'double-optional'` (ICU's default), used by the translator.
- Emoji flags in `/locale`: `regionFlag`, `localeFlag`, `subdivisionFlag`,
  `flagRegion`.
- `setTimeZoneData` in `/timezone`, to replace the bundled tz data at runtime.
- `isDecimal`, `isCalendarDate`, `isLanguageTag` and other shape checks, in place of
  `instanceof`.
- `apps/website`: live examples (Vite, React, Tailwind), translated into 8 languages.
- `examples/tree-shaking`: bundle size measurements against 1.x.
- Vitest bench suites (`yarn bench`).

### Changed

- Upgrade to [tzdb 2026f](https://www.iana.org/time-zones) (1.16.0 has 2025b). Includes British
  Columbia moving to permanent -07 (`America/Vancouver`), Alberta to permanent -06
  (`America/Edmonton`) and Manitoba to permanent -05 (`America/Winnipeg`), all effective
  2026-11-01 in tzdb. `CST6CDT`, `EST5EDT`, `MST7MDT` and `PST8PDT` are zones again (no longer
  links), so they format with GMT-offset names rather than the US metazone names.
- Classes are now plain data and exported functions. Values are immutable plain objects
  (`decimal('1.5')`, `decimalAdd(a, b)`, `decimalToString(d)`; `languageTag(...)` and `tag*`;
  `gregorianDateFromUnixEpoch(...)` and `date*`). Engines are plain records made by functions
  (`getPluralRules`, `createMessageFormatter`, `createLocaleMatcher`, `createUnitConverter`).
  1.x static methods are plain functions (`LanguageResolver.resolve` is
  `resolveLanguageTag`).
- Locale data is a plain `LocaleData` object from `loadLocale(framework, id)` /
  `loadLocaleAsync`, passed first to the locale functions, which keep their 1.x method names
  (`formatDecimal(locale, n, options)`, `formatDate(locale, date, options)`, ...).
- `cldrFramework(options).get(id)` still returns the 1.x-shaped object (`.Numbers`,
  `.Calendars`, `.General`, `.Units`, `.Schema`), built from the functions, with a `data` field
  holding the `LocaleData`.
- Every package is `sideEffects: false` and nothing runs on import, so bundlers drop unused
  code: number formatting for one locale is 41.8 KB min+gzip (111.5 KB in 1.16.0), decimal math
  alone 2.7 KB (5.9 KB).
- Loaded locale data (up to `localeCacheSize`, default 64), `cldrFramework().get()` objects and
  `messageFormatter(locale)` without options are cached.
- The root no longer sets a global default config on import (1.x did, in `@phensley/cldr`);
  `createFramework` and `cldrFramework` default to the packs' config instead.
- The root re-exports all of cldr-core's exports (1.x `@phensley/cldr` listed them).
- `decimalProperties` returns a copy of the coefficient, typed `readonly number[]`.
- Parsed patterns, plural rules and date zone info are readonly in the types.
- `unitConverterAdd` returns a new converter (1.x `add` changed it in place).
- The brace matcher in message parsing honours `disableEscapes`.
- Build output is `dist/esm` (ES modules, one file per module), `dist/types` and `dist/cjs`
  (CommonJS, one rollup bundle per entry with shared chunks, so each module exists once).
- Yarn 4 workspaces (`packages/*`, `apps/*`) and Biome replace pnpm, ESLint and Prettier.

### Removed

- The classes themselves (`Decimal`, `Rational`, `LanguageTag`, `GregorianDate` and the other
  calendar classes, `CLDRFramework`, ...). Their types remain as plain data types.
- `Internals` on the convenience object.
- Internal helpers that were reachable from the package indexes: `parseDatePattern`,
  `getNumberPattern`, `parseWrapper`, `renderDecimal`, `gregorianDaysInYear`, `negatePeriod`
  and others (full list in the notes). They returned shared cached objects that callers could
  change.
- The `patternCacheSize` option no longer does anything (caches are shared and fixed-size).
- The separate `@phensley/*` packages (see Added). `@phensley/cldr-types` and
  `@phensley/cldr-utils` are internal now; `@phensley/cldr-ext-rbnf` (whose public index
  exported only `binarySearch`) moved into the compiler.
- `@phensley/cldr-compiler` is no longer published: it is a private build tool in this repo,
  and the package ships prebuilt packs. Building custom packs is not a supported use for now.
- The UMD bundle (`dist/cldrengine.umd.js`, global `cldrengine`).
- Deep imports into the build (`@phensley/cldr-core/lib/...`): the export map allows only the
  entry points.

## [1.14.0]

## Fixed/Changed

- Upgrade to [CLDR v48.0.0](https://cldr.unicode.org/downloads/cldr-48)

## [1.13.1]

## Fixed/Changed

- Fix for [Temporal date difference spec bug](https://github.com/tc39/proposal-temporal/issues/3141).

## [1.13.0]

## Fixed/Changed

- [Temporal](https://tc39.es/proposal-temporal/docs/)-compatible date math and date difference:
  - New `CalendarDate` `until` and `since` methods and modification of existing `add`, `subtract`, and `difference` methods to be Temporal-compatible.
  - Only integers can be used when adding to a date instance.
- Improvements to `CalendarDate.relativeTime`.
- Exposed currency functions globally
- Added more fine-grained `CalendarDate` to-string methods.

## [1.12.2]

## Fixed/Changed

- Include patch files in `cldr-compiler` package distribution.

## [1.12.1]

## Fixed/Changed

- Fix timezone offset bug in calendar math

## [1.12.0]

## Fixed/Changed

- Upgrade to [CLDR v47](https://cldr.unicode.org/index/downloads/cldr-47)
- Upgrade to [tzdb 2025b](https://www.iana.org/time-zones)

## 1.11.0 skipped

- Upgrade to CLDR v46.1

## [1.10.2]

## Fixed/Changed

- Improvements to interval formatting.
- Added `startOf` and `endOf` methods to `CalendarDate`.
- Exposed additional date methods.

## [1.10.1]

## Fixed/Changed

- Fixed bug in timeData resolution

## [1.10.0]

## Fixed/Changed

- Improvements and fixes to date interval formatting

## [1.9.2]

### Fixed/Changed

- Upgrade to [tzdb 2024b](https://www.iana.org/time-zones)

## [1.9.1]

### Fixed/Changed

- Convert some enums to non-const for use at runtime

## [1.9.0]

### Fixed/Changed

- Upgrade to [CLDR v45](https://cldr.unicode.org/index/downloads/cldr-45)
- Upgrade to [tzdb 2024a](https://www.iana.org/time-zones)

## [1.8.3]

### Fixed/Changed

- Fix for spaces in Japanese unit patterns

## [1.8.2]

### Fixed/Changed

- Clamp all dates to our bounded range for Julian days

## [1.8.1]

## Fixed/Changed

- Fix bug in default calendar selection
- Fix bug in generating Finnish timezones

## [1.8.0]

## Fixed/Changed

- Upgrade to [CLDR v44](https://cldr.unicode.org/index/downloads/cldr-44)
- Upgrade to Typescript 5.3.2
- Created `LocaleResolver` class to split a merged declaration with the `Locale` interface.

## [1.7.3]

## Fixed/Changed

- Fixed context bug affecting datetime intervals.

## [1.7.2]

## Fixed/Changed

- Patch display name for `ajp` language in English locales.

## [1.7.1]

## Fixed/Changed

- Upgrade to [CLDR v43.1](https://cldr.unicode.org/index/downloads/cldr-43#h.qobmda543waj)

## [1.7.0]

## Fixed/Changed

- Upgrade to [CLDR v43](https://cldr.unicode.org/index/downloads/cldr-43)
- Upgrade to [tzdb 2023c](https://www.iana.org/time-zones)

## [1.6.6]

## Added

- Added message formatting option to disable apostrophe escapes.

## [1.6.5]

## Fixed/Changed

- Upgrade to [tzdb 2022g](https://www.iana.org/time-zones)

## [1.6.4]

## Fixed/Changed

- Add `Calendars.timeData` method to fetch preferred and allowed hour cycle skeletons.

## [1.6.3]

## Fixed/Changed

- Add long/short timezone names to `timeZoneInfo` results.

## [1.6.2]

## Fixed/Changed

- Enhanced type safety for unit factor conversions.

## [1.6.1]

## Fixed/Changed

- Fixed missing `node-fetch` runtime dependency for `@phensley/cldr-compiler` package.

## [1.6.0]

## Fixed/Changed

- Upgrade to [CLDR v42](https://cldr.unicode.org/index/downloads/cldr-42)

## [1.5.2]

## Fixed/Changed

- Upgrade to [tzdb 2022e](https://www.iana.org/time-zones)

## [1.5.1]

## Fixed/Changed

- Upgrade to [tzdb 2022b](https://www.iana.org/time-zones)

## [1.5.0]

## Fixed/Changed

- Upgrade to [CLDR v41](https://cldr.unicode.org/index/downloads/cldr-41)

## [1.4.1]

## Fixed/Changed

- Upgrade to [tzdb 2022a](https://www.iana.org/time-zones)

## [1.4.0]

## Fixed/Changed

- Upgrade to [CLDR v40](https://cldr.unicode.org/index/downloads/cldr-40)

## [1.3.3]

## Fixed/Changed

- Fixed internal package dependencies. Packages must depend on others from the same patch level.

## [1.3.2]

## Fixed/Changed

- Fixed internal package dependencies. Packages must depend on others from the same patch level.

## [1.3.1]

## Fixed/Changed

- Set `inlineSources: true` to add Typescript source code to source maps.

## [1.3.0]

## Fixed/Changed

- Upgrade to [CLDR v39](http://cldr.unicode.org/index/downloads/cldr-39)

## [1.2.18]

### Fixed/Changed

- Convert some enums to non-const for use at runtime

## [1.2.17]

### Fixed/Changed

- Backport: Fix for spaces in Japanese unit patterns
- Backport: Clamp all dates to our bounded range for Julian days

## [1.2.16]

### Fixed/Changed

- Fix interval date formatter context

## [1.2.15]

### Fixed/Changed

- Fixed imports in type declaration files

## [1.2.14]

### Added

- Add option to disabled escapes in message formatter

## [1.2.13]

### Fixed/Changed

- Removed unused parameter on `timeData` method.

## [1.2.12]

### Fixed/Changed

- Add `Calendars.timeData` method to fetch preferred and allowed time cycles.

## [1.2.11]

### Fixed/Changed

- Add long/short timezone names to timeZoneInfo results.

## [1.2.10]

### Fixed/Changed

- Build improvements.

## [1.2.9]

### Fixed/Changed

- Fix parsing of extended language subtag.
- Ping all dependencies to same minor version.

## [1.2.8]

## Fixed/Changed

- Set `inlineSources: true` to add Typescript source code to source maps.

## [1.2.7]

### Fixed/Changed

- Upgrade to [tzdb 2021a](https://www.iana.org/time-zones)

## [1.2.6]

### Added

- The `cldr-compiler pack` command now includes the ability to apply patches to the resource packs, allowing you to replace CLDR values with your own. See [the included example](./packages/cldr/example-patch.yaml).
- A new command `cldr-compiler schema` will dump the CLDR data schema used to generate resource packs. This is helpful in identifying the full path to a value you may want to patch.

## [1.2.5]

### Fixed/Changed

- Fix types for character/line order.
- Use default JSON export for version string.

## [1.2.4]

### Added

- Methods on `CalendarDate` for ISO weeks.

## [1.2.3]

### Fixed/Changed

- Upgrade to [tzdb 2020f](https://www.iana.org/time-zones)

## [1.2.2]

### Added

- The `phensley/timezone` package includes a new `TZ.zoneMeta` method to return metadata for a timezone. This can be useful for displaying user interfaces for choosing a timezone. The new properties are:
  - `stdoffset` - Current standard offset, in milliseconds.
  - `latitude` - Latitude to 6 decimal places, for the timezone's "principal location"
  - `longitude` - Latitude to 6 decimal places, for the timezone's "principal location"
  - `countries` - List of ISO 3166 2-letter country codes for countries which overlap the timezone.

- The `cldr.Calendars.timeZoneInfo` result `TimeZoneInfo` now includes the same properties as `TZ.zoneMeta` above, plus the following property:
  - `metazone` Current [CLDR metazone](http://www.unicode.org/reports/tr35/tr35-dates.html#Metazone_Names) for the timezone.

## [1.2.1]

### Fixed/Changed

- Use `tslib ^1.13.0`

## [1.2.0]

### Fixed/Changed

- Project now uses standard semantic versioning, see [README](https://github.com/phensley/cldr-engine/#versioning)
- All `@phensley/*` package interdependencies now use the `^x.x.x` constraint.
- Removed the internal package `@phensley/cldr-schema`, merging its code into `@phensley/cldr-core`.
- Switched from tslint to eslint.
- Modified checksum so that resource packs are now compatible at the patch level. Resource packs must match the `major.minor` version of the `@phensley/cldr-core` package at runtime to ensure schema compatibility.

[1.14.0]: https://github.com/phensley/cldr-engine/compare/v1.13.1...v1.14.0
[1.13.1]: https://github.com/phensley/cldr-engine/compare/v1.13.0...v1.13.1
[1.13.0]: https://github.com/phensley/cldr-engine/compare/v1.12.2...v1.13.0
[1.12.2]: https://github.com/phensley/cldr-engine/compare/v1.12.1...v1.12.2
[1.12.1]: https://github.com/phensley/cldr-engine/compare/v1.12.0...v1.12.1
[1.12.0]: https://github.com/phensley/cldr-engine/compare/v1.10.2...v1.12.0
[1.10.2]: https://github.com/phensley/cldr-engine/compare/v1.10.1...v1.10.2
[1.10.1]: https://github.com/phensley/cldr-engine/compare/v1.10.0...v1.10.1
[1.10.0]: https://github.com/phensley/cldr-engine/compare/v1.9.2...v1.10.0
[1.9.2]: https://github.com/phensley/cldr-engine/compare/v1.9.1...v1.9.2
[1.9.1]: https://github.com/phensley/cldr-engine/compare/v1.9.0...v1.9.1
[1.9.0]: https://github.com/phensley/cldr-engine/compare/v1.8.3...v1.9.0
[1.8.3]: https://github.com/phensley/cldr-engine/compare/v1.8.2...v1.8.3
[1.8.2]: https://github.com/phensley/cldr-engine/compare/v1.8.1...v1.8.2
[1.8.1]: https://github.com/phensley/cldr-engine/compare/v1.8.0...v1.8.1
[1.8.0]: https://github.com/phensley/cldr-engine/compare/v1.7.3...v1.8.0
[1.7.3]: https://github.com/phensley/cldr-engine/compare/v1.7.2...v1.7.3
[1.7.2]: https://github.com/phensley/cldr-engine/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/phensley/cldr-engine/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/phensley/cldr-engine/compare/v1.6.6...v1.7.0
[1.6.6]: https://github.com/phensley/cldr-engine/compare/v1.6.5...v1.6.6
[1.6.5]: https://github.com/phensley/cldr-engine/compare/v1.6.4...v1.6.5
[1.6.4]: https://github.com/phensley/cldr-engine/compare/v1.6.3...v1.6.4
[1.6.3]: https://github.com/phensley/cldr-engine/compare/v1.6.2...v1.6.3
[1.6.2]: https://github.com/phensley/cldr-engine/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/phensley/cldr-engine/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/phensley/cldr-engine/compare/v1.5.2...v1.6.0
[1.5.2]: https://github.com/phensley/cldr-engine/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/phensley/cldr-engine/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/phensley/cldr-engine/compare/v1.4.1...v1.5.0
[1.4.1]: https://github.com/phensley/cldr-engine/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/phensley/cldr-engine/compare/v1.3.3...v1.4.0
[1.3.3]: https://github.com/phensley/cldr-engine/compare/v1.3.1...v1.3.3
[1.3.1]: https://github.com/phensley/cldr-engine/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/phensley/cldr-engine/compare/v1.2.7...v1.3.0
[1.2.18]: https://github.com/phensley/cldr-engine/compare/v1.2.17...v1.2.18
[1.2.17]: https://github.com/phensley/cldr-engine/compare/v1.2.16...v1.2.17
[1.2.16]: https://github.com/phensley/cldr-engine/compare/v1.2.15...v1.2.16
[1.2.15]: https://github.com/phensley/cldr-engine/compare/v1.2.14...v1.2.15
[1.2.14]: https://github.com/phensley/cldr-engine/compare/v1.2.13...v1.2.14
[1.2.13]: https://github.com/phensley/cldr-engine/compare/v1.2.12...v1.2.13
[1.2.12]: https://github.com/phensley/cldr-engine/compare/v1.2.11...v1.2.12
[1.2.11]: https://github.com/phensley/cldr-engine/compare/v1.2.10...v1.2.11
[1.2.10]: https://github.com/phensley/cldr-engine/compare/v1.2.9...v1.2.10
[1.2.9]: https://github.com/phensley/cldr-engine/compare/v1.2.8...v1.2.9
[1.2.8]: https://github.com/phensley/cldr-engine/compare/v1.2.7...v1.2.8
[1.2.7]: https://github.com/phensley/cldr-engine/compare/v1.2.6...v1.2.7
[1.2.6]: https://github.com/phensley/cldr-engine/compare/v1.2.5...v1.2.6
[1.2.5]: https://github.com/phensley/cldr-engine/compare/v1.2.4...v1.2.5
[1.2.4]: https://github.com/phensley/cldr-engine/compare/v1.2.3...v1.2.4
[1.2.3]: https://github.com/phensley/cldr-engine/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/phensley/cldr-engine/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/phensley/cldr-engine/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/phensley/cldr-engine/compare/v1.1.2...v1.2.0
