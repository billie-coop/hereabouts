---
hereabouts-zig: patch
---

Messages format numbers and dates. A locale's message formatter (`messageFormatter`, `createMessageFormatter` in `core.general`) now knows `{n, number}` (also `integer` and `percent`), `{d, date}` and `{d, time}` (`short`, `medium`, `long`, `full`; epoch milliseconds or a `DateInput` object), and `#` in a plural uses the locale's grouping and digits. A format with no formatter used to print nothing; formatting now fails with `error.UnknownFormat`, and `checkCatalogs` reports it as a `.format` problem. A formatter named `number` also formats `#`.
