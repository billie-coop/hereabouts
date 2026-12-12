---
hereabouts: patch
---

A zero sum or difference has the sign IEEE 754 and the General Decimal Arithmetic spec give it: `-1 + 1`, `1 - 1`, `0 - 0` and `0 + -0` are all `0`, where `-1 + 1` and `0 - 0` gave `-0`. Only `-0 + -0` (and `-0 - 0`) stay `-0`. Multiplication and division already took the sign from both operands. Converting -459.67 °F to kelvin now gives 0, not -0.
