---
hereabouts: minor
---

`recurrenceSeries({ start: day(2027, 1, 1), rule: { frequency: 'monthly' } })` checks a whole recurrence series, with its rule and its changed dates, and gives the same object back with the right types. `isRecurrenceSeries` does the same for a series read from stored JSON. Neither looks up a zone's name, which takes the time zone data: the functions that end in `InZone` do.
