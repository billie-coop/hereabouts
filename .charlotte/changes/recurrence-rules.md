---
hereabouts: minor
---

A new entry, `@billie-coop/hereabouts/recurrence`, has the rule for something that repeats, as plain data: `{ frequency: 'monthly', byDay: [{ day: 'tu', nthOfPeriod: 2 }] }` is the second Tuesday of every month. The fields are JSCalendar's (RFC 8984). `recurrenceRule` checks a rule and says which field is wrong and why; `recurrenceRuleFromString` and `recurrenceRuleToString` read and write RRULE text, RSCALE and SKIP included, and the same rule always has the same text. For a series with a time zone, the versions that end in `InZone` convert UNTIL to and from UTC; only those add the time zone data to a bundle. Finding a rule's dates isn't there yet.
