---
hereabouts-zig: patch
---

Cash amounts use the currency's cash digits even without a cash rounding increment: SEK with `.cash = true` formats 1234.56 as `SEK 1,235`, where it gave `SEK 1,234.56`. This affects the 13 currencies whose cash amounts have no minor units in CLDR (AMD, CRC, CZK, GYD, MNT, MUR, NOK, PKR, RSD, SEK, TWD, TZS, UZS).
