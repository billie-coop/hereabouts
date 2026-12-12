---
hereabouts-zig: minor
---

`decimal.multiply` is exact: with an empty MathContext it returns the full product, where it rounded to 28 significant digits. A context with a `precision` or `scale` still rounds. Rational arithmetic is exact through it too, and unit conversions without a context keep the exact product. Pass `.{ .precision = 28 }` for the old result.
