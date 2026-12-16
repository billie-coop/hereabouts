# AGENTS.md

hereabouts: internationalization for JavaScript and TypeScript, built on Unicode CLDR, plus a
port to Zig. The README's Development section describes the layout.

## Setup and checks

- `mise install` installs the pinned Node, Bun and Zig (`mise.toml`). Then `bun install`.
- Run Bun through mise (mise activated in your shell, or `mise x -- bun …`): a global Bun can be
  the wrong version.
- `bun run verify` runs what CI runs: build, `vp check`, `serenity-now --check`, type check, API
  reports, the tests and the Zig tests. Run it before opening a pull request.
- Bun installs and runs scripts; Vitest, tsc and Rollup run on Node. `bunfig.toml` saves exact
  versions and installs only releases at least 14 days old (charlotte, our own, excepted).

## Rules

- `@billie-coop/hereabouts` is published from `packages/hereabouts` by the Release workflow.
  Its export map, the `dist/` layout (ESM, CommonJS, types) and the locale data (`data/`,
  `locale-json/`) are its public surface: change them only on purpose, with a change file that
  says so.
- The locale data ships in the same package as the library it's built for. The Zig package
  checks its `locale-json/` checksum, which covers the library's `major.minor`, so the data
  and both libraries are released together.
- The API reports in `packages/hereabouts/etc` are checked in; `bun run api:local` updates them.
- Generated files say what generates them (`bun run zig-data`, `bun run conformance`, the
  `generate-*` scripts). Regenerate, don't edit by hand.
- The Zig package is the repo root (`build.zig.zon`). Its releases are `zig-v<version>` tags;
  `v<version>` tags are the npm package's. `zig fmt` formats the Zig sources.
- Don't edit a version or `CHANGELOG.md` by hand: charlotte writes them (below).
- serenity-now (`serenity-now.config.jsonc`) owns each JS/TS workspace's workspace
  dependencies, its tsconfig `paths`, `references` and `customConditions`, and the root
  `tsconfig.json`'s project list (compiler options are in `tsconfig.options.json`). After
  changing imports between workspaces, or adding one, run `bun run sync` (after `bun run build`:
  the `./data/*` and `./locale-json/*` exports name the built locale data) and commit what it
  changes. It doesn't cover the Zig package or `placeholders/`.
- Each export of `@billie-coop/hereabouts` names its source first with the `@billie-coop/source`
  condition, for tsc in the repo; npm users' tools get `dist/`. tsconfig files serenity-now
  reads must be valid for TypeScript 7 (no `baseUrl`, target `es5` or moduleResolution
  `node`): the library builds from `packages/hereabouts/tsconfig.build.json`, which keeps
  target es5 so the published output doesn't change.
- `vp check` lints and formats (Oxlint and Oxfmt, set up in `vite.config.ts`); `bun run
  check:fix` fixes what it can.

## Releasing

Releases run through [charlotte](https://github.com/billie-coop/charlotte) (`@billie-coop/charlotte`,
a root devDependency pinned exactly, run as `bun run charlotte`), set up the way charlotte
releases itself. `.charlotte/config.json` has two products:

- `hereabouts`: the npm package. Version in `packages/hereabouts/package.json`, changelog
  `CHANGELOG.md`, tags `v<version>`. Deploy targets `npm` (charlotte's `charlotte-npm publish`:
  builds, packs, tries the tarball from ESM and CommonJS, publishes with trusted publishing
  and provenance; pre-releases to `next`; CI only, no rollback) and `docs` (`charlotte-github
  run-workflow`: runs `docs.yml` at the tag and waits, so the site matches what's on npm).
- `hereabouts-zig`: the Zig package. Version in `build.zig.zon`, changelog `zig/CHANGELOG.md`,
  tags `zig-v<version>`. No targets: the tag is the release.

- A pull request that changes a product's files adds a change file:
  `bun run charlotte add hereabouts:patch --note "…"` (`minor`, `major`, or `none` for a change
  users won't notice). The note is what users read in the changelog. CI's Change files check
  fails without one.
- No version-bump pull request: run the Release workflow (`release.yml`) by hand from `main`
  for one product, once as a dry run (the default), then with dry run unticked. Through
  charlotte's release action (pinned to charlotte's tag in `release.yml`), it runs `verify`,
  then `charlotte version`, `commit` and `push` (the release commit and its tag on
  main), `charlotte release` (the GitHub release), and deploys to the product's targets.
- The library's version is built into the conformance cases and the Zig package's generated
  files, so `charlotte version hereabouts` regenerates them into its release commit (the
  product's `generate`: `bun run regenerate`), and the release runs `vp check`, `zig fmt --check`
  and the tests again (the release action's `check`) before pushing.
- charlotte records each deploy in `.charlotte/deploys/<product>.json` on main; deploy only
  through `charlotte deploy`, or the record goes stale.
- `bun run charlotte status` shows each product's version, next release and pending change
  files.
