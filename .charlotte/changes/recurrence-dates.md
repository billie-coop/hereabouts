---
hereabouts: minor
---

`@billie-coop/hereabouts/recurrence` finds the dates of a rule. `recurrenceNext` gives the first date after a point, `recurrencePrevious` the last one before it, and `recurrenceBetween` the dates from one point up to another, for a start and a rule: `recurrenceNext({ start: day(2026, 1, 31), rule }, day(2026, 2, 28))`. For a time in a time zone, `recurrenceNextInZone`, `recurrencePreviousInZone` and `recurrenceBetweenInZone` take instants, and give each date as what the clocks show and as an instant; only those add the time zone data to a bundle. Every field of a rule works, and so does moving dates that don't exist (`skip`), in the Gregorian calendar. Dates are worked out as you ask for them, so a series that started years ago is quick, and a rule that can never match ends.
