---
hereabouts: minor
---

A recurrence series can have single dates that are cancelled, moved or added, as plain data in `removed`, `moved` and `added`, and the functions in `@billie-coop/hereabouts/recurrence` that find dates take them into account. Each date they give now has an `id`, such as `2026-12-15T09:00:00`: the date the rule gave, before any move. It stays the same when the date moves, so an app can keep a booking, a note or a payment under it.
