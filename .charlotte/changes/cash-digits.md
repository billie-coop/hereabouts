---
hereabouts: patch
---

Cash amounts use the currency's cash digits even without a cash rounding increment. `formatCurrency(en, '1234.56', 'SEK', { cash: true })` gave `SEK 1,234.56`; it now gives `SEK 1,235`. This affects the 13 currencies whose cash amounts have no minor units in CLDR (AMD, CRC, CZK, GYD, MNT, MUR, NOK, PKR, RSD, SEK, TWD, TZS, UZS). With `cash: true` the amount is now rounded to the cash digits for every currency, before any `minimumFractionDigits` pads it.
