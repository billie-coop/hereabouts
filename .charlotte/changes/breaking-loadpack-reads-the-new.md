---
hereabouts-zig: minor
---

Breaking: loadPack reads the new per-language locale data JSON (the npm package's locale-json/<language>.json, and zig/packs/en.json), which stores each region as its changes from its CLDR parent. The old resource packs no longer load.
