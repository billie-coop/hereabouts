---
hereabouts: minor
---

Messages format numbers and dates. `messageFormatter(locale)` now knows `{n, number}` (also `integer` and `percent`), `{d, date}` and `{d, time}` (`short`, `medium`, `long`, `full`), and `#` in a plural uses the locale's grouping and digits: `1,234 items` where it printed `1234 items`, and `1.0 items` keeps its digits. A format with no formatter, such as `{n, foo}` or `{n, number}` in the standalone `createMessageFormatter` or a translator, used to print an empty string; it now throws "Unknown format 'foo' in a message", and `checkCatalogs` reports it as a `format` problem. A custom formatter named `number` also formats `#`.
