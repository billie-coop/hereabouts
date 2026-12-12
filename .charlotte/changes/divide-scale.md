---
hereabouts: patch
---

Division with a `scale` keeps every digit when the dividend has a positive exponent: `decimalDivide('1e12', 512, { scale: 0 })` gave `1953000000`; it now gives `1953125000`. Division without a context or with a `precision` was already right.
