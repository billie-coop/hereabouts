# Tree-shaking comparison

Small entry points that use one area of the library, bundled with rollup + terser, compared
with the same usage against 1.x.

```bash
bun run build                                          # builds packages/hereabouts/dist
node examples/tree-shaking/measure.mjs --v1 <path>  # <path>: a built 1.x checkout (v1.16.0)
```

`@billie-coop/hereabouts` imports (root and subpaths) are resolved through the export map's
`module` condition (`packages/hereabouts/dist/esm`), honouring the package's `sideEffects`
flag, the way a bundler resolves them from `node_modules`. (The 1.x entries import
`@phensley/*` from the 1.x checkout.) Each
bundle is then run (with English's core locale data from `packages/hereabouts/data`, or a 1.x
resource pack) to check it works; the outputs are in the last column. The locale data is loaded
at runtime and is not part of any bundle: an app's imports of `@billie-coop/hereabouts/data/...`
add the data it imports on top (`data/en`, the core data for English, is 12 KB, 2.6 KB
gzipped).

Options: `MODULES=20` lists the largest modules in each bundle; `PROBE=1` also bundles
`side-effects-probe.js`, which uses a single trivial export and should come out at a few bytes
if no module has import-time side effects.

## Results (2026-12-15, locale data modules, tzdb 2026f)

| entry | what it does | min | gzip | 1.x min | 1.x gzip |
|---|---|---|---|---|---|
| `numbers.js` / `numbers-1x.js` | load 'en', formatDecimal + formatCurrency | 116.6 KB | **44.7 KB** | 363.9 KB | 111.5 KB |
| `dates.js` / `dates-1x.js` | load 'en', formatDate (standard + skeleton) | 284.3 KB | **88.8 KB** | 364.0 KB | 111.5 KB |
| `decimal.js` / `decimal-1x.js` | Decimal arithmetic only (`/decimal`) | 5.0 KB | **2.2 KB** | 17.4 KB | 5.9 KB |
| `days.js` | day math only (`/datetime`), no zone | 2.4 KB | **1.2 KB** | | |
| `local-date-times.js` | local date-times, nth weekdays, week numbers, no zone | 5.4 KB | **2.2 KB** | | |
| `recurrence-rules.js` | check a recurrence rule, read and write RRULE text (`/recurrence`), no zone | 10.8 KB | **4.2 KB** | | |
| `recurrence-dates.js` | find the dates of a recurrence rule (`/recurrence`), no zone | 17.7 KB | **6.8 KB** | | |
| `convenience.js` | convenience object (`cldrFramework().get('en').Numbers...`) | 331.9 KB | 106.2 KB | | |
| `side-effects-probe.js` | only `cldrVersion()` | 0.03 KB | | | |

The two day entries were added and measured on 2026-12-23, and the two
recurrence entries on 2026-12-24.

The 2026-11-03 measurement had 107.2 KB / 41.7 KB for numbers. Part of the difference is the
locale data modules: assembling a locale from them needs the section tables
(`core/resource/autogen.sections.ts`, each unit's category and the common languages, 7.9 KB
before minifying) and the code in `core/resource/`, in place of the resource pack reader. The
1.x columns were measured on 2026-11-01.

Notes:

- `days.js`, `local-date-times.js` and the two recurrence entries use no zone, so none may have the
  time zone database in it (about 32 KB gzipped). `MODULES=20` shows what is in each.
- In 1.x every entry ships the whole library: the `Calendars`/`Numbers`/... classes reference
  everything, and the packages are not marked side-effect free (and can't be: the default
  schema config is installed by an import side effect).
- What remains in the numbers bundle is what loading locale data and formatting a number
  needs: the schema config the data was built with (~27 KB minified, the list of locale,
  currency, unit and zone ids), plural rules, likely-subtags data, Decimal, and the number
  formatting functions.
- Dates also need the time zone database (~128 KB before minification) and every calendar
  system, since the calendar is chosen at runtime from the locale (`-u-ca-...`) or options.
- The convenience object binds every function, so it is about the size of 1.x.
