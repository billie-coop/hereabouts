---
hereabouts: patch
hereabouts-zig: patch
---

Time zone names (patterns z to zzzz) follow CLDR's standard and daylight offsets where CLDR gives them, not tzdb's isdst flag. America/Vancouver, Edmonton, Winnipeg and Inuvik, on daylight time all year from 2026-11-01, format as "Pacific Daylight Time" (PDT), "Mountain Daylight Time" (MDT) and "Central Daylight Time" (CDT), where they said "Pacific Standard Time" and so on at the daylight offset. America/Coyhaique and America/Punta_Arenas say "Chile Summer Time" (was "Chile Standard Time"); Europe/Dublin's winter is "Greenwich Mean Time" and its summer "Irish Standard Time" (they were swapped), and so were Africa/Windhoek's names from 1994 to 2017. Offsets and the date's daylight saving flag are unchanged.
