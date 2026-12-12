---
hereabouts-zig: patch
---

A zero sum or difference has the sign IEEE 754 gives it: `-1 + 1` and `0 - 0` are `0`, not `-0`; only `-0 + -0` stays `-0`.
