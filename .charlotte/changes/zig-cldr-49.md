---
hereabouts-zig: minor
---

Moves to CLDR 49.0.0 (from 48.2.0), in step with the npm package: regenerated schema, zone, locale, plural, currency and unit data, and the en pack. Date skeleton matching now picks CLDR 49's two-digit-year skeletons (`yy`, "’18") only when a two-digit year is asked for, so `yyyy` still gives "2018".
