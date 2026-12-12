---
hereabouts: patch
---

Importing decimal functions from the package root costs what importing them from @billie-coop/hereabouts/decimal does, also when the importing file is CommonJS to esbuild (a .js or .ts file in a "type": "commonjs" package): about 3.9 KB gzipped for decimalAdd, down from 8.9 KB. The timezone tables and other top-level values are now free of side effects.
