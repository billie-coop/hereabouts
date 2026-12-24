---
hereabouts: minor
---

`@billie-coop/hereabouts/datetime` has a local date-time, a day and a time of day with no time zone: `localDateTimeParse('2026-12-15T09:00')`. It has one storable, sortable text (`2026-12-15T09:00:00`), compares, adds hours and minutes across midnight, and converts to and from an instant in a zone with the same rules as `dayAtTime`. Two more additions: `dayNthWeekdayOf` finds the second Tuesday or last Friday of a month or year, and gives undefined when there isn't one; `dayWeekOfYear`, `dayFromWeekOfYear` and `weeksInYear` work with week numbers, ISO 8601's by default or with any first day and minimum days in week 1. Code that only uses days still doesn't include the time zone data.
