# hereabouts

Internationalization for JavaScript and TypeScript, built on Unicode CLDR data: numbers, exact
decimal math, currencies, dates and time zones, units, plurals, messages, app translations and
locale matching, for 429 locales.

Everything is plain data and plain functions. Locale data is a plain object you pass to the
functions you import, and bundlers drop the rest: formatting numbers for one locale is about
42 KB min+gzip, decimal math alone about 3 KB.

hereabouts is a port of [cldr-engine](https://github.com/phensley/cldr-engine) by Patrick
Hensley: a spiritual successor, not a drop-in replacement. See
[A port of cldr-engine](#a-port-of-cldr-engine) and [Coming from 1.x](#coming-from-1x).

**Status:** early releases (0.x) on npm as `@billie-coop/hereabouts`. Until 1.0, a minor
version (0.2, 0.3) may change the API.

Live examples: [billie-coop.github.io/hereabouts](https://billie-coop.github.io/hereabouts/)
([source](https://github.com/billie-coop/hereabouts/tree/main/apps/website)).

- [Install](#install)
- [Example](#example)
- [Entry points](#entry-points)
- [Locale data](#locale-data)
- Guides: [numbers and currencies](#numbers-and-currencies), [decimal math](#decimal-math),
  [days, times and time zones](#days-times-and-time-zones),
  [time zone data](#time-zone-data), [translating an app](#translating-an-app),
  [ICU messages](#icu-messages), [plurals](#plurals),
  [language tags, locales and flags](#language-tags-locales-and-flags),
  [locale matching](#locale-matching), [unit conversion](#unit-conversion),
  [the convenience object](#the-convenience-object)
- [What's in it](#whats-in-it)
- [A port of cldr-engine](#a-port-of-cldr-engine)
- [Development](#development)

## Install

```sh
npm install @billie-coop/hereabouts
```

## Example

```typescript
import {
  createFramework, loadLocale, formatDecimal, formatCurrency,
  dayFromString, dayAdd, formatDay, formatInstant,
  decimal, decimalAdd, decimalToString, localeFlag,
} from '@billie-coop/hereabouts';
import deData from '@billie-coop/hereabouts/data/de';

// Locale data is imported like code: a language's core data, plus any sections it needs.
const framework = createFramework({ data: [deData] });
const de = loadLocale(framework, 'de-DE');

formatDecimal(de, '1234.567', { maximumFractionDigits: 2 }); // '1.234,57'
formatCurrency(de, '1234.5', 'EUR');                           // '1.234,50 €'

// Days have no time and no zone; instants are epoch ms, read in an explicit zone.
const due = dayFromString('2026-01-31');
formatDay(de, dayAdd(due, { months: 1 }));                     // '28.02.2026'
formatInstant(de, Date.UTC(2026, 2, 29, 12), 'Europe/Berlin', { datetime: 'short' });
                                                               // '29.03.26, 14:00'

decimalToString(decimalAdd(decimal('0.1'), '0.2'));           // '0.3'
localeFlag('de-AT');                                           // '🇦🇹'
```

## Entry points

One package with subpath exports. The root has everything that needs locale data plus most
of the subpaths; a subpath is useful when you only need that part, or for what the root doesn't
include (`/recurrence`, `/timezone`, `/unit-converter`). The same function imported from the root
and from a subpath is the same function.

| import from | contents |
|---|---|
| `@billie-coop/hereabouts` | locale data and the locale functions (number, currency, unit, date and list formatting, display names, calendars), plus everything in `/datetime`, `/decimal`, `/messageformat`, `/plurals`, `/language-tag`, `/locale`, `/locale-matcher`; the [convenience object](#the-convenience-object) |
| `@billie-coop/hereabouts/datetime` | `Day`, `TimeOfDay`, instants, zones |
| `@billie-coop/hereabouts/recurrence` | [rules for repeating dates](#recurrence-rules), their dates, and RRULE text |
| `@billie-coop/hereabouts/decimal` | arbitrary precision decimals and rationals |
| `@billie-coop/hereabouts/timezone` | the IANA time zone database (`tz*`, `setTimeZoneData`) |
| `@billie-coop/hereabouts/messageformat` | ICU message formatting and the translator |
| `@billie-coop/hereabouts/plurals` | plural rules |
| `@billie-coop/hereabouts/language-tag` | BCP 47 language tag parsing |
| `@billie-coop/hereabouts/locale` | locale resolution and emoji flags |
| `@billie-coop/hereabouts/locale-matcher` | locale matching |
| `@billie-coop/hereabouts/unit-converter` | unit conversion |
| `@billie-coop/hereabouts/data/...` | [locale data](#locale-data), one module per language and section |

Node gets CommonJS (`require` and `import` both work). Bundlers that read the `module`
condition (Vite, webpack, esbuild, Rollup) get ES modules and drop what you don't use; the
package has no side effects on import. TypeScript finds the types with any
`moduleResolution` (`node`, `node16`, `bundler`).

## Locale data

Locale data is imported like code, so a bundler includes only what an app imports, and a
missing piece fails with an error that names its import. Each language has a core module, with
what formatting numbers, currencies (symbols), dates, plurals, lists and messages needs, for its
default region:

```typescript
import { createFramework, formatCurrency, loadLocale } from '@billie-coop/hereabouts';
import en from '@billie-coop/hereabouts/data/en';
import enGB from '@billie-coop/hereabouts/data/en/regions/GB';
import enCurrencyNames from '@billie-coop/hereabouts/data/en/currency-names';

const framework = createFramework({ data: [en, enGB, enCurrencyNames] });
formatCurrency(loadLocale(framework, 'en-GB'), '1234.5', 'GBP'); // '£1,234.50'
```

| import | contents | English, gzipped |
|---|---|---|
| `data/<language>` | core data, for the default region (`data/en`: en-US) | 2.6 KB |
| `data/<language>/regions/<region>` | a region's differences from its CLDR parent (it imports the parent) | 0.1-1.9 KB |
| `data/<language>/regions` | every region | 1.0 KB |
| `data/<language>/currency-names` | `getCurrencyDisplayName` | 2.6 KB |
| `data/<language>/currency-plural-names` | `formatCurrency` with `style: 'name'` (with `currency-names`) | 3.5 KB |
| `data/<language>/language-names` | `getLanguageDisplayName` for the 165 languages that CLDR's modern coverage names or that have locale data | 1.2 KB |
| `data/<language>/language-names-rare` | the other language names | 2.7 KB |
| `data/<language>/region-names` | `getRegionDisplayName` | 2.0 KB |
| `data/<language>/script-names` | `getScriptDisplayName` | 1.4 KB |
| `data/<language>/time-zone-names` | zone names in dates (long and full times, `z`, `v`, `V`), `timeZoneInfo` | 4.0 KB |
| `data/<language>/date-fields` | relative times (`formatRelativeTime`, `formatRelativeTimeField`) and `dateField` | 0.9 KB |
| `data/<language>/units-<category>` | `formatQuantity` and unit names for one CLDR category: `units-duration`, `units-length`, `units-mass`, ... (22) | 0.2-1.0 KB each |
| `data/<language>/numbers-<system>` | a numbering system other than the language's own (`-u-nu-thai`) | 0.1 KB |
| `data/<language>/calendar-<calendar>` | the `buddhist`, `japanese` and `persian` calendars | 0.9-1.0 KB |
| `data/<language>/all` | all of the above | |

A language's other scripts are `data/<language>-<Script>` (`data/zh-Hant`, `data/sr-Latn`), with
the same sections. A locale whose language isn't imported throws. One whose region or script
isn't imported uses the language's default region or locale (en-AU without `regions/AU` formats
like en-US), and the `localeFallback` option says how loudly:

| `localeFallback` | when CLDR has the region or script but it wasn't imported |
|---|---|
| `'warn'` (default) | use the default, and `console.warn` the import to add, once per locale |
| `'throw'` | throw an error that names the import |
| `'silent'` | use the default without a word |

```typescript
createFramework({ data: [en, enGB], localeFallback: 'throw' });
loadLocale(framework, 'en-AU');
// Error: Locale data for en-Latn-AU is not loaded, so en-Latn-US is used:
//   import '@billie-coop/hereabouts/data/en/regions/AU'
```

A region or script that CLDR doesn't have for the language (fr-US, en-ZZ) always uses the default,
quietly, as it always has. `'throw'` suits tests and development; an app that lets people pick
any locale but imports only some regions may prefer `'silent'`.

Add data later, for example after a dynamic `import()`:

```typescript
import { addLocaleData } from '@billie-coop/hereabouts';

addLocaleData(framework, (await import('@billie-coop/hereabouts/data/fr')).default);
```

The modules are ES modules (Node 22.12 and later can also `require` them). Each is built for this
version of the library, so use the data from the same installed package. A loaded locale is
cached per framework (64 by default, `localeCacheSize`). `availableLocales()` lists the 429
locales; `resolveLocale` and `createLocaleMatcher` pick one for a user.

## Numbers and currencies

```typescript
import { formatCurrency, formatDecimal, formatQuantity, getCurrencyForRegion } from '@billie-coop/hereabouts';

formatDecimal(en, '1234567.891', { style: 'short' });              // '1.2M'
formatDecimal(en, 0.256, { style: 'percent' });                      // '26%'
formatCurrency(en, '1234.5', 'JPY');                                 // '¥1,234' (no decimals, half-even)
formatCurrency(en, '-1234.5', 'EUR', { style: 'accounting' });      // '(€1,234.50)'
formatQuantity(en, { value: '42.195', unit: 'kilometer' }, { length: 'short' }); // '42.195 km'
getCurrencyForRegion('CH');                                          // 'CHF'
```

Numbers can be strings, numbers or decimals, and are formatted from their exact digits.
Every formatter has a `...ToParts` variant that returns typed parts for markup.

## Decimal math

Decimals are immutable plain values. Create one with `decimal()` from a number or string, and
operate on it with the `decimal*` functions, which return new values. Functions that take a
decimal also accept a number or string. Rationals work the same way (`rational()`,
`rationalAdd()`, `rationalToDecimal()`, ...). Decimals are plain objects, so they survive
`JSON.stringify` and `structuredClone`.

```typescript
import { decimal, decimalAdd, decimalCompare, decimalMultiply, decimalSetScale, decimalToString } from '@billie-coop/hereabouts/decimal';

const total = decimalAdd(decimal('0.1'), '0.2');
decimalToString(total); // '0.3'
decimalCompare(total, 0.3); // 0
decimalToString(decimalSetScale('2.665', 2)); // '2.66' (half-even rounding by default)

// Multiplication is exact unless a MathContext ({ scale } or { precision }) rounds it;
// division rounds to 28 digits unless a MathContext says otherwise.
decimalToString(decimalMultiply('1234567890123456789', '9876543210987654321'));
// '12193263113702179522374638011112635269'
decimalToString(decimalMultiply('4.32', '9.461e12', { precision: 3 })); // '40900000000000'
```

## Days, times and time zones

A JavaScript `Date` is an instant read in the device's time zone, so a due date stored as
`2026-01-31` becomes a different moment on every device and the wrong day on a server running
in UTC. `@billie-coop/hereabouts/datetime` keeps the kinds of value apart:

- **`Day`**: a calendar day, `{ year, month, day }`. No time, no zone. Due dates, birthdays.
- **`TimeOfDay`**: a wall clock time, `{ hour, minute, second, millis }`. No day, no zone.
  "Remind me at 9:00", an alarm.
- **`LocalDateTime`**: a day and a time of day, `{ day, time }`. No zone. An event's start,
  stored as `2026-12-15T09:00:00`.
- **Instant**: a moment, milliseconds since 1970 UTC (`Date.now()`). Payments, `created_at`.
- **Zone**: an IANA id such as `'America/Vancouver'`.

Day and time-of-day math is exact integer arithmetic and never touches a zone. Only a few
functions take one: they answer "what day is it there?" and "when is 9:00 there?". Daylight
saving time is handled in those functions and nowhere else.

```typescript
import { dayAdd, dayAtTime, dayFromString, dayToday, dayToString, dayUntil, timeOfDay } from '@billie-coop/hereabouts/datetime';

const due = dayFromString('2026-01-31');
dayToString(dayAdd(due, { months: 1 })); // '2026-02-28' (clamped to the month end)
dayUntil(dayToday('America/Vancouver'), due); // days left, in Vancouver

// 9:00 on the due date in Tokyo, as an instant (skipped / repeated times handled like Temporal)
dayAtTime(due, timeOfDay(9), 'Asia/Tokyo');
```

**A day and a time together.** `LocalDateTime` has one text for each value, and for years 0000
to 9999 the text sorts in date order. Adding hours or minutes moves to the next day when it
passes midnight; days, weeks, months and years work as in `dayAdd`.

```typescript
import { localDateTimeAdd, localDateTimeFromString, localDateTimeToInstant, localDateTimeToString } from '@billie-coop/hereabouts/datetime';

const start = localDateTimeFromString('2026-12-15T23:30');
localDateTimeToString(start); // '2026-12-15T23:30:00'
localDateTimeToString(localDateTimeAdd(start, { minutes: 45 })); // '2026-12-16T00:15:00'
localDateTimeToInstant(start, 'America/New_York'); // the same rules as dayAtTime
```

**The second Tuesday, the last Friday.** `dayNthWeekdayOf` counts from the start of the day's
month or year, or from the end with a negative number. Weekdays are 1 = Sunday to 7 = Saturday.
It returns `undefined` when there isn't one, and never moves to another day.

```typescript
import { day, dayNthWeekdayOf } from '@billie-coop/hereabouts/datetime';

const december = day(2026, 12, 1);
dayNthWeekdayOf(december, 2, 3, 'month'); // 2026-12-08, the second Tuesday
dayNthWeekdayOf(december, -1, 6, 'month'); // 2026-12-25, the last Friday
dayNthWeekdayOf(december, 5, 2, 'month'); // undefined: it has four Mondays
```

**Week numbers** follow ISO 8601 unless you say otherwise: weeks start on Monday, and week 1 has
at least 4 days in the year. The week comes with its own year, because the first days of January
can be in the last week of the year before.

```typescript
import { day, dayFromWeekOfYear, dayWeekOfYear, weeksInYear } from '@billie-coop/hereabouts/datetime';

dayWeekOfYear(day(2027, 1, 1)); // { year: 2026, week: 53 }
dayFromWeekOfYear({ year: 2026, week: 53 }); // 2026-12-28, its first day
weeksInYear(2026); // 53

// Weeks start on Sunday and week 1 has 1 January in it, as in the United States. For a
// locale, pass firstDayOfWeek(locale) and minDaysInFirstWeek(locale), from the root.
dayWeekOfYear(day(2027, 1, 1), 1, 1); // { year: 2027, week: 1 }
```

Values are plain objects (readonly in the types, not frozen). Every function checks its
inputs: an invalid day or time of day (including a hand-built `{ year: 2026, month: 2, day: 30 }`),
a week the year doesn't have, a non-integer duration, an unknown zone, or an instant that is NaN, infinite or outside
JavaScript `Date`'s range throws a `RangeError`. The parse functions return `undefined` for
text that isn't valid (an unknown zone passed to `instantParse` still throws). Nothing rolls
over silently. Instants are milliseconds; a fractional one is floored.

**Scheduling.** To schedule something at a wall clock time, store the day (or a rule that picks
days), the `TimeOfDay`, and either a zone ("9:00 Vancouver time", pinned) or nothing ("9:00
wherever I am", floating, resolved with the device's current zone). Compute the instant with
`dayAtTime` when you need it. Don't store the computed instant as the source of truth: a daily
9:00 is not every 24 hours across a clock change, and governments change time zone rules.

**Formatting** with locale data, from the root: `formatDay`, `formatDayInterval`,
`formatDayRelative`, `formatTimeOfDay`, `formatInstant`, `formatInstantRelative`. The CLDR
calendar dates (`formatDate`, Gregorian, ISO-8601, Japanese, Persian and Buddhist calendars,
skeletons, intervals, relative time) are in the root too.

Day math alone is about 1.2 KB min+gzip, or 2.2 KB with local date-times, nth weekdays and week
numbers; the zone functions add the time zone database (about 32 KB). Moving from date-fns:
[examples/date-fns-migration](https://github.com/billie-coop/hereabouts/tree/main/examples/date-fns-migration).

## Recurrence rules

`@billie-coop/hereabouts/recurrence` has the rule for something that repeats, as plain data. It
finds the dates, and reads and writes the rule as RRULE text, the form calendar apps use.

```typescript
import { day } from '@billie-coop/hereabouts/datetime';
import { recurrenceRule, recurrenceRuleFromString, recurrenceRuleToString } from '@billie-coop/hereabouts/recurrence';

// The second Tuesday of every month, until the end of the year
const rule = recurrenceRule({
  frequency: 'monthly',
  byDay: [{ day: 'tu', nthOfPeriod: 2 }],
  until: day(2026, 12, 31),
});
recurrenceRuleToString(rule); // 'FREQ=MONTHLY;UNTIL=20261231;BYDAY=2TU'

recurrenceRuleFromString('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH');
// { frequency: 'weekly', interval: 2, byDay: [{ day: 'tu' }, { day: 'th' }] }
```

A rule has no time zone, and says nothing about when the series starts. It can be stored as JSON
or as its text. Rules that mean the same because only the order of a list differs, or a default
such as `interval: 1` is spelled out, have the same text.

### Finding the dates

A start and a rule make a series. The start is a `Day` for whole days, or a `LocalDateTime` for
something at a time, and you ask with, and get back, the same kind of value:

```typescript
import { day } from '@billie-coop/hereabouts/datetime';
import { recurrenceBetween, recurrenceNext, recurrencePrevious } from '@billie-coop/hereabouts/recurrence';

// The last day of every month
const rent = { start: day(2026, 1, 31), rule: recurrenceRule({ frequency: 'monthly', byMonthDay: [-1] }) };

recurrenceNext(rent, day(2026, 2, 28)); // { id: '2026-03-31', start: 2026-03-31 }, the first after that day
recurrencePrevious(rent, day(2026, 2, 28)); // { id: '2026-01-31', start: 2026-01-31 }, the last before it
recurrenceBetween(rent, { from: day(2026, 2, 28), before: day(2026, 4, 30) });
// 2026-02-28 and 2026-03-31, with `from` and without `before`
```

When there are no more, next and previous give `undefined`. Dates are worked out as you ask for
them, so a series that started 20 years ago is quick too.

For a time in a time zone, use the functions that end in `InZone`. They take instants, and give
both what the clocks show and the instant:

```typescript
import { day, localDateTime, timeOfDay } from '@billie-coop/hereabouts/datetime';
import { recurrenceNextInZone } from '@billie-coop/hereabouts/recurrence';

const meeting = {
  start: localDateTime(day(2026, 12, 1), timeOfDay(9)),
  rule: recurrenceRule({ frequency: 'weekly' }),
  zone: 'America/Vancouver',
};
recurrenceNextInZone(meeting, Date.now());
// { id: '2026-12-29T09:00:00', start: 2026-12-29T09:00:00, instant: 1798560000000 }
```

- The start is always the first date of the rule, and `count` includes it, even when it doesn't fit.
- What the rule leaves out comes from the start: `{ frequency: 'weekly' }` from a Tuesday is every
  Tuesday. A yearly rule with days of the month and no month is in the start's month, as RFC 8984
  says; rrule.js uses every month.
- Dates that don't exist, such as 31 April, are left out and not counted. `skip: 'backward'` or
  `'forward'` moves them to the day before or after.
- When the clocks change, 9:00 stays 9:00. A time that's skipped moves forward by the gap (2:30
  becomes 3:30), and one that happens twice is the first one.
- An `until` that is a `Day` includes all of that day. When the start is a `Day`, hours, minutes
  and seconds in the rule are ignored, and an hourly rule or finer is an error.
- Dates are only found in the Gregorian calendar, up to the year 9999. Another one, such as
  `rscale: 'hebrew'`, throws a `RangeError` that says it's not supported.

### Cancelling, moving and adding single dates

A series can have dates that were `removed`, `moved` or `added` by hand. They're plain data too, so
the whole series can be stored as JSON, and the same functions take them into account:

```typescript
import { recurrenceBetweenInZone } from '@billie-coop/hereabouts/recurrence';

const at = (d: number, hour: number) => localDateTime(day(2026, 12, d), timeOfDay(hour));

// A team meeting every Tuesday at 9:00. The 8th is cancelled, the 15th is on Wednesday at 10:00
// instead, and there's an extra one on Friday the 18th at 14:00.
const changed = {
  ...meeting,
  removed: ['2026-12-08T09:00:00'],
  moved: { '2026-12-15T09:00:00': at(16, 10) },
  added: [at(18, 14)],
};
recurrenceBetweenInZone(changed, { from: Date.UTC(2026, 11, 7), before: Date.UTC(2026, 11, 21) });
// { id: '2026-12-15T09:00:00', start: 2026-12-16T10:00:00, instant: 1797440400000 }
// { id: '2026-12-18T14:00:00', start: 2026-12-18T14:00:00, instant: 1797627600000 }
```

Every date has an `id`: the date the rule gave, before any move, as text. Keep a booking, a note or
a payment under it, and it still belongs to that date after it moves. `removed` and `moved` name a
date by its id. To undo a change, take it out again.

- **Show `start`, and store `id`.** They differ for a moved date, and when the clocks change: 2:30
  that is skipped has `start` 3:30 and 2:30 in its id.
- **Moved and added dates can be anywhere**, also before the start or after `until`. `count`
  includes a removed date, and doesn't include an added one.
- **Two dates can be at the same time**, when one was moved onto another. `recurrenceBetween` gives
  both. `recurrenceNext` and `recurrencePrevious` give only one of them, so don't step from date to
  date with those to list them all.
- **One id is one date.** Adding a date that the series already has changes nothing, also when that
  one was moved away. An id in `removed` is out, whatever else is said about it.
- **An id has to be written exactly as you got it.** Anything else throws a `RangeError`, because a
  cancelled date would quietly be back.

**Changing the rule or the start later** can change the ids. Changing the time of the series, say
from 9:00 to 9:30, changes every one, because the time is in the id. Then a removed or moved date
whose id the rule no longer gives does nothing, and what your app keeps under that id has no date
any more. So end the series with `until`, and start another one: the ids of past dates stay. Added
dates after the `until` are still there, so take those to the new series. If you change the rule in
place instead, compare the ids you have with the ones that come out now, and ask people about the
rest.

### Checking, storing and RRULE text

**Checking.** `recurrenceRule` returns the rule, or throws a `RangeError` that says what's wrong:
`byWeekNo needs a yearly rule, and this one is monthly`. `isRecurrenceRule` gives true or false, and
`recurrenceRuleParse` gives `undefined` for text that isn't a valid rule. Reading accepts what has
one meaning (lower case, a leading `RRULE:`, spaces around the parts) and refuses what it would have
to ignore or guess, such as a part it doesn't know or one given twice.

**Other calendars.** A rule can name any calendar, such as `rscale: 'hebrew'`, and have leap months,
so that none is lost when you store it, though only Gregorian dates can be found.

**until** is the same kind of value as the start of the series: a `Day` for whole days, or a
`LocalDateTime` for a series with a time. RRULE text has it in UTC when the start has a time zone
(`UNTIL=20261231T140000Z`). Only for those, use the functions that take the zone, which add the time
zone data to your bundle:

```typescript
import { recurrenceRuleFromStringInZone, recurrenceRuleToStringInZone } from '@billie-coop/hereabouts/recurrence';

const daily = recurrenceRuleFromStringInZone('FREQ=DAILY;UNTIL=20261231T140000Z', 'America/New_York');
daily.until; // 2026-12-31T09:00:00, the local time
recurrenceRuleToStringInZone(daily, 'America/New_York'); // 'FREQ=DAILY;UNTIL=20261231T140000Z'
```

**JSCalendar** (RFC 8984) has the same rule with the same fields. Only `until` differs: there it's
text.

```typescript
import { type LocalDateTime, localDateTimeFromString, localDateTimeToString } from '@billie-coop/hereabouts/datetime';

// From JSCalendar data to a rule, and back
const rule = recurrenceRule({ ...data, until: data.until && localDateTimeFromString(data.until) });
const again = { ...rule, until: rule.until && localDateTimeToString(rule.until as LocalDateTime) };
```

It always has a time there, so give a `Day` one first: `localDateTime(rule.until, timeOfDay(0))`.

Finding dates is about 6.7 KB min+gzip, and rules and RRULE text about 4.2 KB, or 8.1 KB together.
The functions that take a zone add the time zone database: about 41 KB for everything.

## Time zone data

The full IANA tz database (2026f), compact, decoded on first use. Deprecated ids and aliases
resolve to their canonical zone. Offsets are in milliseconds.

```typescript
import { defaultTimeZoneData, setTimeZoneData, tzFromUTC, tzFromWall, tzResolveId } from '@billie-coop/hereabouts/timezone';

tzResolveId('Pacific/Samoa'); // 'Pacific/Pago_Pago'
tzFromUTC('America/New_York', 1584549000000);
// { abbr: 'EDT', dst: 1, offset: -14400000, zoneid: 'America/New_York' }

// A wall clock time in a zone: the UTC instant and the zone info
tzFromWall('America/New_York', 1583633400000);
// [1583651400000, { abbr: 'EDT', dst: 1, offset: -14400000, zoneid: 'America/New_York' }]

// Replace the data (same RawData format, e.g. generated by tztool from a newer release)
setTimeZoneData(myRawData);
setTimeZoneData(defaultTimeZoneData); // back to the bundled data
```

`setTimeZoneData` changes the data every function in the package uses, the root's date
formatters included.

## Translating an app

The translator puts an app's own text into several languages: catalogs, fallback, plurals,
type-checked keys and arguments, and a test that keeps every catalog in step. The example
site is translated this way
([apps/website/src/i18n](https://github.com/billie-coop/hereabouts/tree/main/apps/website/src/i18n)).

**1. A source catalog.** One object with every message in your source language, keyed by the
message itself. Using the text as the key keeps code readable (`t('Save changes?')`) and means a
missing translation still shows sensible text.

```ts
// i18n/en.ts
export const en = {
  'Save changes?': 'Save changes?',
  'due {date}': 'due {date}',
  '{count} invoices': '{count, plural, one {# invoice} other {# invoices}}',
};
export type MessageKey = keyof typeof en;
```

Messages are ICU message format: `{name}` placeholders, `{n, plural, ...}`, `{x, select, ...}`.
Apostrophes need no escaping (`Here's {name}`), except right before a brace: write `l''{name}`
for a French elision, or use a typographic `’` (`checkCatalogs` reports the mistake as a lost
placeholder). If your keys are ids instead of text, declare the catalog `as const` so its
messages keep their literal types; placeholders are then read from the messages. Each argument
is typed by its use (`MessageArgTypes`): a plural or selectordinal count and `{n, number}` take a
number or a Decimal, select and plain placeholders a string, number, boolean or Decimal, other
formatters anything. Quoted text such as `'{braces}'` is not a placeholder.

**2. One catalog per language.**

```ts
// i18n/de.ts
import type { MessageCatalog } from '@billie-coop/hereabouts/messageformat';
import type { MessageKey } from './en';

export const de: MessageCatalog<MessageKey> = {
  'Save changes?': 'Änderungen speichern?',
  'due {date}': 'fällig am {date}',
  '{count} invoices': '{count, plural, one {# Rechnung} other {# Rechnungen}}',
};
```

`MessageCatalog<MessageKey>` only accepts keys that exist in the source catalog. Catalog ids are
languages or locales: `'de'`, `'pt'`, `'pt-PT'`, `'zh-Hant'`.

**3. One translator.**

```ts
// i18n/index.ts
import { createTranslator, translate } from '@billie-coop/hereabouts/messageformat';

export const translator = createTranslator({ source: en, catalogs: { de, fr, ja, 'pt-PT': ptPT } });

translate(translator, 'de-AT', '{count} invoices', { count: 3 }); // "3 Rechnungen"
translate(translator, 'ko', 'Save changes?');                      // "Save changes?" (no catalog)
translate(translator, 'de', 'Save chnages?');     // compile error: not a key of the source catalog
translate(translator, 'de', '{count} invoices');  // compile error: count is missing
```

- **Fallback:** a locale uses its most specific catalog that has the message (`pt-PT`, then
  `pt`), then the source.
- **Plurals follow the text:** an English fallback on a Japanese device uses English plural
  rules; a `pt-PT` catalog uses Portugal's rules, a `pt` catalog Brazil's.
- **Cached:** create the translator once. Messages are parsed once and plural rules built once
  per language; a message without braces or apostrophes isn't parsed at all.
- **Locale ids** can be device-style (`en_CA`) or BCP 47 (`en-CA`).

In a UI framework, wrap `translate` with the current locale, e.g. a React hook returning
`(key, ...args) => translate(translator, locale, key, ...args)`; format numbers, dates and
currencies with the locale functions and pass the formatted strings as arguments.

**4. A test.**

```ts
// i18n.test.ts
import { checkCatalogs } from '@billie-coop/hereabouts/messageformat';
import { translator } from '.';

test('catalogs match the source', () => {
  expect(checkCatalogs(translator)).toEqual([]);
});
```

`checkCatalogs` reports, per catalog and key: `missing` and `extra` keys, `placeholders` that
differ from the source message, `unbalanced` braces, and plurals or selects with `no-other`
case. Pass `{ complete: false }` while translations are still in progress to skip missing keys.

Related helpers: `messageArgNames(pattern)` lists a message's placeholders,
`isMessageKey(translator, s)` tells whether a runtime string is a key (for messages that arrive
as data, such as validation errors), and `resolveMessage(translator, locale, key)` returns the
message and the catalog it came from.

## ICU messages

For messages that aren't part of a translated catalog, a message formatter parses and caches
ICU messages. With locale data, `messageFormatter(locale)` returns one that uses the locale's
plural rules and formats: `#` and `{n, number}` print the number's own digits with the locale's
grouping (`1,234 items`, `1.0 items`), `{n, number, integer}` and `{n, number, percent}` round,
and `{d, date}` / `{d, time}` take `short`, `medium` (the default), `long` or `full` and a Date,
epoch milliseconds (both UTC), a `{ date, zoneId }` or a CalendarDate:

```typescript
const f = messageFormatter(locale); // en-US
formatMessage(f, '{n, plural, one {# item} other {# items}}', [], { n: 1234 }); // '1,234 items'
formatMessage(f, 'Due {d, date, short}', [], { d: Date.UTC(2026, 0, 5) });     // 'Due 1/5/26'
```

Standalone, from `/messageformat` with plural rules from `/plurals`:

```typescript
import { createMessageFormatter, formatMessage } from '@billie-coop/hereabouts/messageformat';
import { getPluralRules } from '@billie-coop/hereabouts/plurals';

const formatter = createMessageFormatter({ plurals: getPluralRules('en') });
const likes =
  '{count, plural, offset:1 =0 {Be the first to like this} =1 {You liked this} ' +
  'one {You and someone else liked this} other {You and # others liked this}}';

formatMessage(formatter, likes, [], { count: 3 }); // 'You and 2 others liked this'
formatMessage(formatter, '{0, select, male {his} female {her} other {their}} {item}', ['female'], { item: 'parka' });
// 'her parka'
formatMessage(formatter, '{place, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}', [], { place: 3 });
// '3rd'
```

Messages can also be parsed ahead of time (`parseMessagePattern`) and evaluated later
(`evaluateMessage`), and custom formatters (`{word foo upper}`) plugged in through
`formatters`; one named `number` also formats `#`. A message that uses a format with no
formatter throws, and `checkCatalogs` reports it. Apostrophes follow ICU: `Here's {name}`
needs no escaping, and `'{'` or `''` quote as in ICU. Pass `apostropheMode: 'double-required'`
for cldr-engine 1.x's handling, where every apostrophe quotes.

## Plurals

Cardinal, ordinal and range plural rules for every CLDR language, evaluated on exact decimals.

```typescript
import { getPluralRules, pluralCardinal, pluralOrdinal } from '@billie-coop/hereabouts/plurals';

pluralCardinal(getPluralRules('en'), '1.0'); // 'other'
pluralCardinal(getPluralRules('fr'), '1.0'); // 'one'
pluralCardinal(getPluralRules('pl'), 5);     // 'many'
pluralOrdinal(getPluralRules('en'), 23);     // 'few'
```

## Language tags, locales and flags

```typescript
import { languageTag, parseLanguageTag, tagCompact, tagExpanded } from '@billie-coop/hereabouts/language-tag';
import { flagRegion, localeFlag, regionFlag, resolveLanguageTag } from '@billie-coop/hereabouts/locale';

tagCompact(parseLanguageTag('en_us'));                    // 'en-US'
tagExpanded(languageTag(undefined, 'latn', 'us', 'PoSiX', { u: ['ca-gregory'] }));
// 'und-Latn-US-posix-u-ca-gregory'

// Likely subtags and aliases
tagExpanded(resolveLanguageTag('und-Hant')); // 'zh-Hant-TW'
tagExpanded(resolveLanguageTag('iw'));       // 'he-Hebr-IL'
```

Emoji flags need no emoji data: a flag is two regional indicator characters, and the 259
regions that have one are a short list in the code.

```typescript
regionFlag('SC');                // '🇸🇨'
regionFlag('419');               // undefined: Latin America has no flag
localeFlag('ja');                // '🇯🇵', from the likely region
localeFlag('en-UK');             // '🇬🇧', old codes are replaced
localeFlag('en-GB-u-sd-gbsct');  // '🏴󠁧󠁢󠁳󠁣󠁴󠁿', Scotland, from the subdivision extension
flagRegion('🇫🇷');               // 'FR'
```

## Locale matching

Picks the supported locale closest to what the user asked for, using CLDR's language distance
data, so `en-AU` gets `en-GB` and `es-MX` gets `es-419`.

```typescript
import { createLocaleMatcher, matchLocale } from '@billie-coop/hereabouts/locale-matcher';

const matcher = createLocaleMatcher('en, en_GB, zh, pt_AR, es-419');
matchLocale(matcher, 'en-AU'); // distance 3, locale en_GB
matchLocale(matcher, 'es-MX'); // distance 4, locale es-419
```

## Unit conversion

Exact conversion between CLDR units, with factors kept as rationals.

```typescript
import { decimalToString } from '@billie-coop/hereabouts/decimal';
import { convertUnits, createUnitConverter, LENGTH, unitFactors } from '@billie-coop/hereabouts/unit-converter';

const converter = createUnitConverter({ length: unitFactors(LENGTH) });
decimalToString(convertUnits(converter, 'length', '1.5', 'mile', 'yard')!); // '2640'
```

The converter is a plain immutable record: `unitConverterAdd` returns a new one. A
`MathContext` passed to `convertUnits` also rounds the combined conversion factor, so results
can differ in the last digit (3 feet at precision 7 is 0.9999999 yards).

## The convenience object

cldr-engine 1.x's object API is still available, built from the functions. It includes
everything, so it doesn't tree-shake:

```typescript
import { cldrFramework } from '@billie-coop/hereabouts';

const cldr = cldrFramework({ data: [en] }).get('en-US');
cldr.Numbers.formatDecimal('1234.567'); // '1,234.567'
cldr.Calendars.formatDate({ date: Date.now(), zoneId: 'America/New_York' }, { date: 'long' });
```

It has 1.x's shape, but what it returns is plain data with no methods: a date from
`cldr.Calendars.toGregorianDate(...)` has no `.add`, and `cldr.General.messageFormatter()` has
no `.format`. Pass them to functions instead: `dateAdd(date, { day: 1 })`,
`formatMessage(formatter, message, args, named)`. See [Coming from 1.x](#coming-from-1x).

## What's in it

- Number, currency, percent, compact and unit formatting, as strings or parts.
- Arbitrary precision decimal and rational math.
- `Day`, `TimeOfDay` and instants with explicit IANA time zones, and date, interval and relative
  time formatting. Gregorian, ISO-8601, Japanese, Persian and Buddhist calendars.
- Rules for repeating dates: their dates, with or without a time zone, and RRULE text.
- The IANA time zone database, with aliases and deprecated ids resolved.
- Cardinal, ordinal and range plural rules.
- ICU message formatting, and a translator for an app's own text.
- Display names for languages, scripts, regions, currencies, units and calendar fields; list
  formatting; measurement system and text direction.
- Language tag parsing, likely-subtag resolution and distance-based locale matching.
- Emoji flags for regions and locales.
- Unit conversion between CLDR units.

CLDR 49.0.0 and tzdb 2026f, 428 locales.

## A port of cldr-engine

hereabouts is derived from [cldr-engine](https://github.com/phensley/cldr-engine)
(`@phensley/cldr` 1.16.0), written by Patrick Hensley and licensed under Apache-2.0. Nearly
all of the hard work is his: the resource pack design that fits a language's CLDR data into one
compact file, the decimal math, the time zone encoding, the date skeleton matcher, the
message formatter, the locale matcher, and the test suite that made this port checkable. Thank
you, Patrick.

The port was started in a fork (`billie-coop/cldr-engine`) and changed enough to become its own
library. The files here are modified from cldr-engine's; the original copyright notices are kept,
and [NOTICE](https://github.com/billie-coop/hereabouts/blob/main/NOTICE) records the derivation.

### What changed

- **One package.** cldr-engine's ~15 `@phensley/*` packages are one package,
  `@billie-coop/hereabouts`, with [subpath exports](#entry-points). The root exports what
  `@phensley/cldr` exported.
- **Plain data and functions instead of classes.** Values (`Decimal`, dates, language tags,
  ...) are immutable plain objects; engines (plural rules, message formatter, locale matcher,
  unit converter) are plain records made by `create*`/`get*` functions. A locale is a plain
  `LocaleData` object passed to functions such as `formatDecimal(locale, n)`, which keep their
  1.x method names. Nothing runs on import, so bundlers drop what isn't used: numbers for one
  locale went from 111.5 KB to 41.7 KB min+gzip, decimal math alone from 5.9 KB to 2.7 KB
  ([examples/tree-shaking](https://github.com/billie-coop/hereabouts/tree/main/examples/tree-shaking)).
- **Days, times and instants** (new): `Day`, `TimeOfDay`, epoch-ms instants and explicit IANA
  zones, with Temporal-style disambiguation around clock changes, and locale formatters. Meant
  to replace date-fns.
- **App translations** (new): `createTranslator`, `translate` and `checkCatalogs`, with
  type-checked keys and placeholders, catalog fallback, and ICU's apostrophe rules.
- **Caching:** loaded locale data, bound convenience objects and default message formatters are
  cached, where 1.x rebuilt them on every call.
- **Emoji flags** (new): `regionFlag`, `localeFlag`, `subdivisionFlag`, `flagRegion`.
- **CLDR 49.0.0** (1.16.0 has 48.2.0). Locales that CLDR 49 moved below modern coverage
  (ba, nb, rm, shn, ti) are kept; ht is gone, as CLDR 49 has no data for it.
- **tzdb 2026f** (1.16.0 has 2025b).
- **Repo:** Bun workspaces and Vite+ instead of pnpm, ESLint and Prettier; a live example
  site in `apps/website` (Vite, React, Tailwind). The UMD bundle is gone.

### What didn't change

- The locale data. Built from the same CLDR 48.2.0 data, the resource packs held the same data
  as 1.16.0's; only their `version` and `checksum` fields differed. The compiler still builds
  them, then splits each into the [`data/` modules](#locale-data).
- Formatting results: on CLDR 48.2.0, differential runs against 1.16.0 over all 429 locales
  (2.2 million locale API calls, plus the value types and engines) found no differences, and the
  1.x test suite ran with its assertions unchanged. Since the move to CLDR 49, results differ
  where CLDR's data does.

### Coming from 1.x

hereabouts is a spiritual successor to cldr-engine, not a drop-in replacement: code written for
1.x needs changes. The locale functions keep their 1.x method names, and the
[convenience object](#the-convenience-object) keeps 1.x's shape, but there are no classes. A
method call on a value or an engine becomes a function call that takes it as the first
argument:

| 1.x | hereabouts |
|---|---|
| `new CLDRFramework({ loader }).get('en')` | `cldrFramework({ data: [en] }).get('en')`; for the functions, `loadLocale(createFramework({ data: [en] }), 'en')`, with `en` imported from `@billie-coop/hereabouts/data/en` |
| `cldr.Numbers.formatDecimal(n, options)` | the same on the object, or `formatDecimal(locale, n, options)` |
| `date.add({ day: 1 })`, `date.subtract(...)` | `dateAdd(date, { day: 1 })`, `dateSubtract(date, ...)` |
| `date.toISOString()` | `dateToISOString(date)` |
| `cldr.General.messageFormatter().format(message, args, named)` | `formatMessage(cldr.General.messageFormatter(), message, args, named)` |
| `new Decimal('0.1').add('0.2').toString()` | `decimalToString(decimalAdd('0.1', '0.2'))` |
| `new Decimal(x).setScale(2)` | `decimalSetScale(x, 2)` |
| `new Rational(1, 3)` | `rational(1, 3)` |
| `pluralRules.get('en').cardinal(n)` | `pluralCardinal(getPluralRules('en'), n)` |
| `new LocaleMatcher(supported).match(desired)` | `matchLocale(createLocaleMatcher(supported), desired)` |
| `LanguageResolver.resolve(tag)` | `resolveLanguageTag(tag)` |
| `TZ.fromWall(zoneId, wall)`, `TZ.resolveId(id)` | `tzFromWall(zoneId, wall)`, `tzResolveId(id)` from `/timezone` |
| `converter.add('length', new UnitFactors(LENGTH))` | `unitConverterAdd(converter, 'length', unitFactors(LENGTH))`, from `/unit-converter`; it returns a new converter |
| `converter.convert(category, n, from, to)` | `convertUnits(converter, category, n, from, to)` |
| `x instanceof Decimal`, `x instanceof CalendarDate` | `isDecimal(x)`, `isCalendarDate(x)` |

What's gone:

- **Classes.** Values and engines are plain immutable records, with no methods and no
  `instanceof`.
- **The UMD bundle.** Use the ES module or CommonJS build.
- **Resource packs, loaders and the custom pack compiler** (`@phensley/cldr-compiler`). Locale
  data ships built, as modules under `data/` that apps import.
- **The small standalone packages** (`@phensley/decimal`, `@phensley/plurals`,
  `@phensley/timezone`, ...). Their code is in `@billie-coop/hereabouts`, under
  [subpath exports](#entry-points) such as `@billie-coop/hereabouts/decimal`.

The full working log, with the design rules, measurements, deviations from 1.x and open
questions, is
[notes/functional-rewrite.md](https://github.com/billie-coop/hereabouts/blob/main/notes/functional-rewrite.md).

## Development

Bun workspaces; `mise.toml` pins Node, Bun and Zig (`mise install`). Bun installs and runs the
scripts; the tests and the build run on Node.

- `packages/hereabouts`: the library. Sources in `src/<entry>` (`src/core` is the root's
  locale functions; `src/types` and `src/utils` are internal), tests in `__tests__/<entry>`.
- `packages/cldr-compiler`: private build tool that downloads CLDR and writes the locale data
  (`data/`, and `locale-json/` for the Zig package) and generated code. It runs from its
  TypeScript sources with tsx.
- `apps/website`: the live examples.
- `zig/`: a port of the library to Zig ([zig/README.md](zig/README.md)), kept in step with the
  TypeScript by the shared cases in `conformance/` (`bun run conformance`, `bun run zig-data`).
- `.charlotte/`: releases, with [charlotte](https://github.com/billie-coop/charlotte). Pull
  requests carry change files (`bun run charlotte add hereabouts:patch --note "…"`), and the
  Release workflow cuts the version, tags it, publishes to npm and deploys the site. The Zig
  package releases the same way, as `hereabouts-zig`.

```sh
bun install
bun run build       # the library (dist/esm, dist/types, dist/cjs), then the locale data
bun run check       # vp check (Oxlint and Oxfmt)
bun run sync        # serenity-now: workspace dependencies and tsconfig references follow the imports (sync:check to check)
bun run typecheck   # TypeScript
bun run test        # vp test (Vitest)
bun run test:zig    # the Zig package's tests (zig build test)
bun run api         # API Extractor reports, one per entry (packages/hereabouts/etc)
bun run verify      # all of the above, as CI runs them
bun run dev         # live examples (apps/website)

packages/hereabouts/smoke/run.sh   # pack, install with Vite/webpack/esbuild/TypeScript, check
```

### Benchmarks

Benchmark suites use Vitest's bench mode and live in
`packages/hereabouts/__benchmarks__/<entry>/*.bench.ts`. They are not part of the test run.
Build first: some read the built output.

```sh
bun run build
bun run bench                 # all suites
bun run bench dates           # files matching "dates"

# save a baseline, change something, then compare against it
bun run bench --outputJson bench-results/before.json
bun run bench --compare bench-results/before.json
```

`bench-results/` is git-ignored. Run a comparison at least twice; differences under ~5% are
usually noise. Vitest runs the TypeScript sources through its own module loader, which adds a
cost to every cross-module call, so absolute numbers are lower than in a Node app.
`__benchmarks__/root/cjs.bench.ts` loads the built CommonJS (`dist/cjs`) with Node's own
`require`, as a server would. The older `benchmark.js` suites are `bun run bench:legacy`.

## License

Apache-2.0 ([LICENSE](https://github.com/billie-coop/hereabouts/blob/main/LICENSE)). See
[NOTICE](https://github.com/billie-coop/hereabouts/blob/main/NOTICE) for the copyright notices.

    Copyright 2018-present Patrick Hensley (cldr-engine)
    Copyright 2026 Billie Co-op (hereabouts, modifications)

## Affiliation

This project is not affiliated with [Unicode Inc.](https://unicode.org) or the
[Unicode CLDR](https://cldr.unicode.org/) project.
