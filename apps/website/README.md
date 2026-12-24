# website

Live examples of the library: numbers, currency, decimal math, days / times / zones, repeating
dates, units, lists and messages, and locale matching. Every example shows the call next to its result, for
any of the 429 locales and any time zone. Vite + React + Tailwind.

```sh
bun run build           # from the repo root: builds the packages and the locale data
bun run dev             # dev server
bun run website:build   # static site in apps/website/dist (relative paths, works under any base URL)
```

Locale data is loaded on demand, one chunk per language (`data/<language>/all`, every section
and region), straight from `packages/hereabouts/data`. The app imports the built package
(`dist/esm`), so rebuild the library after changing it.

The page's own text is translated with the library's translator (`src/i18n`): an English source
catalog keyed by its text, one catalog per language (de, fr, es, pt, ja, zh, zh-Hant, ar), and
`src/i18n/i18n.test.ts` checking them with `checkCatalogs`. The text follows the chosen locale.
To add a message, add it to `en.ts`, use it with `t(...)` (TypeScript checks the key and its
placeholders), and add it to each catalog; the test fails until every catalog has it.

It replaces the old `cldr-engine-react-demo` (Create React App + Redux) with the function
API and adds the day / time / zone examples.

The overview has a responsive feature mosaic: varied tile sizes show live visual examples.
Each tile opens to its full examples and controls. The locale and time zone apply to every card. The
shared Billie co-op shell defaults to dark regardless of the system theme. The header’s
Light/Dark switch remembers the visitor’s choice in `billie-coop-theme` localStorage when
available. An inline head script applies it before styles load, avoiding a theme flash.
Shared neutral colors have an indigo accent for hereabouts. The demo content follows the
selected locale, including right-to-left Arabic. The introduction and documentation are in English.

Documentation lives at `#docs` with section links such as `#docs/locale-data`, so direct links
work on GitHub Pages without a server fallback. The guide in `src/Docs.tsx` follows the root
README and links to it for the full reference; keep its examples in sync when the API changes.

Repeating dates (`#docs/repeating-dates`) are documented in `src/recurrence`, not in the root
README, and tests keep them true:

- `examples/*.ts` are the examples as the page shows them. `examples.test.ts` runs each one and
  compares the outputs. An output is a comment on the lines right below a statement.
- `api.ts` lists every function and type. `api.test.ts` compares it with the library's API report.
- `choices.ts` has the live example's dates and the code it shows. `choices.test.ts` runs that code.
