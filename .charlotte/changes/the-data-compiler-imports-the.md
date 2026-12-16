---
hereabouts: none
---

The data compiler imports the library by package name rather than by relative path, and the library's build runs the CLDR download before compiling the locale data. Nothing changes for npm users: the package's exports, dist/ and locale data are the same.
