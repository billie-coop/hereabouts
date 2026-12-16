#!/usr/bin/env -S node --conditions=@billie-coop/source

// The compiler runs from its TypeScript sources, and the library's: the
// @billie-coop/source condition resolves @billie-coop/hereabouts to src/. So it
// needs no build of its own.
require("tsx/cjs");
require("../src/cli/compiler").main();
