---
hereabouts-zig: patch
---

Time zones keep daylight saving time after 2037, as in the npm package: each zone's rule for later years is in the data (an optional eighth field in the packed form, `Zone.rule` in the decoded one) and is applied after the last transition.
