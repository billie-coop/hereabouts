---
hereabouts: patch
---

`decimal()` accepted a sign in the middle of a number and moved it to the front: `'1-2'` parsed as -12. A sign is now only allowed at the start of the number or of its exponent; anywhere else throws `Misplaced sign character at <index>`.
