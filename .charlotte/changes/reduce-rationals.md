---
hereabouts: minor
---

Rational arithmetic reduces its results to lowest terms: `rationalAdd('1/3', '1/6')` gives `1 / 2`, where it gave `9 / 18`. `rationalAdd`, `rationalSubtract`, `rationalMultiply` and `rationalDivide` scale both parts to integers and divide by their greatest common divisor, so long sums stay small and exact. Values don't change, but `rationalToString` and the numerator and denominator do. `rational('9 / 18')` itself is not reduced.
