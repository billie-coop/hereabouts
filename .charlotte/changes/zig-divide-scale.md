---
hereabouts-zig: patch
---

`decimal.divide` with a `scale` keeps every digit when the dividend has a positive exponent (1e12 / 512 at scale 0 is 1953125000, not 1953000000).
