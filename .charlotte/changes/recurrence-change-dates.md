---
hereabouts: minor
---

Changing one date of a recurrence series takes one call, which gives a new series: `recurrenceRemove(meeting, date.id)` cancels it, `recurrenceMove(meeting, date.id, to)` moves it, `recurrenceAdd(meeting, date)` adds one, and `recurrenceRestore(meeting, date.id)` puts it back.
