#!/usr/bin/env bash
# charlotte's `npm` deploy target for the `hereabouts` product: builds and packs
# packages/hereabouts, installs the tarball in an empty project as a user would,
# and publishes it. charlotte runs it at the release tag with CHARLOTTE_VERSION
# and CHARLOTTE_PRERELEASE.
#
# In GitHub Actions it publishes with npm trusted publishing and provenance (no
# token). It runs only in CI (`"from": "ci"` in .charlotte/config.json).
# DRY_RUN=1 runs everything up to `npm publish --dry-run`.
set -euo pipefail

NAME='@billie-coop/hereabouts'
DIR=packages/hereabouts
: "${CHARLOTTE_VERSION:?run through charlotte deploy, or set CHARLOTTE_VERSION}"
PRERELEASE="${CHARLOTTE_PRERELEASE:-}"

VERSION=$(node -p "require('./$DIR/package.json').version")
if [[ "$VERSION" != "$CHARLOTTE_VERSION" ]]; then
  echo "$DIR/package.json is $VERSION, not $CHARLOTTE_VERSION" >&2
  exit 1
fi
if npm view "$NAME@$VERSION" version > /dev/null 2>&1; then
  echo "$NAME@$VERSION is already on npm" >&2
  exit 1
fi

# The whole build: the resource packs carry the version, and the compiler that
# writes them is a workspace of its own.
bun run build

# devDependencies aren't needed on the registry. Bun's pack writes out catalog:
# versions, and runs prepack and postpack (the README, LICENSE and NOTICE come
# from the repo root); the grep makes sure no workspace: or catalog: version is
# left in the packed package.json.
OUT=$(mktemp -d)
cp "$DIR/package.json" "$OUT/package.json.orig"
trap 'cp "$OUT/package.json.orig" "$DIR/package.json"' EXIT
(cd "$DIR" && npm pkg delete devDependencies && bun pm pack --destination "$OUT")
TARBALL=$(ls "$OUT"/*.tgz)
if tar -xOzf "$TARBALL" package/package.json | grep -qE '"(workspace|catalog):'; then
  echo "workspace: or catalog: version left in the packed package.json" >&2
  exit 1
fi

# Install it in an empty project and import it, from ESM and CommonJS.
TRY="$OUT/try"
mkdir -p "$TRY"
(
  cd "$TRY"
  npm init --yes > /dev/null
  npm install --no-audit --no-fund "$TARBALL"
  node --input-type=module -e "await import('$NAME'); console.log('Imported $NAME')"
  node -e "require('$NAME'); console.log('Required $NAME')"
)

DIST_TAG=latest
if [[ -n "$PRERELEASE" ]]; then DIST_TAG=next; fi
ARGS=("$TARBALL" --access public --tag "$DIST_TAG")
if [[ -n "${DRY_RUN:-}" ]]; then
  ARGS+=(--dry-run)
elif [[ "${GITHUB_ACTIONS:-}" == true ]]; then
  ARGS+=(--provenance)
fi
npm publish "${ARGS[@]}"
