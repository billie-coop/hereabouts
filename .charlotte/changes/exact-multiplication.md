---
hereabouts: minor
---

`decimalMultiply` is exact: without a MathContext it returns the full product, where it rounded to 28 significant digits (`1234567890123456789 × 9876543210987654321` gave `…8010000000000` instead of `…8011112635269`). A context with a `precision` or `scale` still rounds. Rational multiplication, addition and subtraction are exact through it too, and unit conversions without a context keep the exact product of the value and the factor. Pass `{ precision: 28 }` for the old result.
