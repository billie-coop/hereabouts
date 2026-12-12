---
hereabouts: patch
---

Time zones keep daylight saving time after 2037. The bundled data lists each zone's transitions only up to 2037, and from 2038 on 108 zones fell back to standard time all year: New York in July 2040 came out at -05:00, so `formatInstant` printed 11:00 instead of 12:00. Each zone's rule for later years (its POSIX TZ string) is now in the data and applied after the last transition, for UTC and wall-clock lookups alike. Custom data from `setTimeZoneData` without the rule works as before.
