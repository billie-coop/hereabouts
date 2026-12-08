# AGENTS.md

hereabouts: internationalization for JavaScript and TypeScript, built on Unicode CLDR, plus a
port to Zig. The README's Development section describes the layout.

## Setup and checks

- `mise install` installs the pinned Node, Bun and Zig (`mise.toml`). Then `bun install`.
- `bun run verify` runs what CI runs: build, Biome, type check, API reports, the tests and the
  Zig tests. Run it before opening a pull request.
- Bun installs and runs scripts; Vitest, tsc and Rollup run on Node. `bunfig.toml` saves exact
  versions and installs only releases at least 14 days old.

## Rules

- `@billie-coop/hereabouts` is published from `packages/hereabouts` by the manual release
  workflow. Its export map, the `dist/` layout (ESM, CommonJS, types) and the packs are its
  public surface: change them only on purpose, with a CHANGELOG entry.
- The resource packs' checksum covers the library's `major.minor`, so packs and library are
  released together.
- The API reports in `packages/hereabouts/etc` are checked in; `bun run api:local` updates them.
- Generated files say what generates them (`bun run zig-data`, `bun run conformance`, the
  `generate-*` scripts). Regenerate, don't edit by hand.
- The Zig package is the repo root (`build.zig.zon`). Its releases are `zig-v<version>` tags;
  `v<version>` tags are the npm package's. `zig fmt` formats the Zig sources.
- Biome lints and formats; it stays until Oxfmt reaches 1.0.
