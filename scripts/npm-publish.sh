#!/usr/bin/env bash
# Publish the current release to npm, signing in first if needed. Run it from any folder of the repo:
#   bash scripts/npm-publish.sh                      build the release tag in a temp folder, then publish it
#   bash scripts/npm-publish.sh path/to/file.tgz     publish a tarball that is already packed and tested
#   add --dry-run to do everything except sign in and publish
# It never builds in your checkout, and it stops if the version is already on npm. npm sign-ins last two hours, so expect
# a browser sign-in most times, and a 2FA check on the publish itself. .github/workflows/publish-npm.yml needs neither.
set -euo pipefail

PKG=chartreuse
REG=https://registry.npmjs.org/
export CHARTREUSE_INTERNAL=1 CHARTREUSE_TELEMETRY=0 CHARTREUSE_NO_STAR=1

say() { printf '\n==> %s\n' "$*"; }
die() { printf '\nStopped: %s\n' "$*" >&2; exit 1; }

DRY=0; TGZ=""
for a in "$@"; do
  case "$a" in
    --dry-run) DRY=1 ;;
    -h|--help) echo "Usage: bash scripts/npm-publish.sh [file.tgz] [--dry-run]"; exit 0 ;;
    -*) die "unknown option $a" ;;
    *) [ -z "$TGZ" ] || die "give one tarball at most"; [ -f "$a" ] || die "no file at $a"; TGZ="$(cd "$(dirname "$a")" && pwd)/$(basename "$a")" ;;
  esac
done

# The build needs Node 22 or later; on a Mac the newer Node is often Homebrew's while the shell picks an old one.
node_major() { node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }
if [ "$(node_major)" -lt 22 ] && [ -x /opt/homebrew/bin/node ]; then export PATH="/opt/homebrew/bin:$PATH"; fi
[ "$(node_major)" -ge 22 ] || die "Node 22 or later is needed (found $(node -v 2>/dev/null || echo none))"

TMP="$(mktemp -d "${TMPDIR:-/tmp}/npm-publish.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# 0 = on npm, 1 = not on npm; anything else (network, registry down) stops the script rather than guessing.
on_npm() {
  local code
  code="$(curl -sS -o /dev/null -w '%{http_code}' "$REG$PKG/$1?t=$(date +%s)")" || die "could not reach the npm registry"
  case "$code" in 200) return 0 ;; 404) return 1 ;; *) die "the npm registry answered $code" ;; esac
}
stop_if_published() { if on_npm "$1"; then say "$PKG $1 is already on npm. Nothing to publish."; exit 0; fi; }
sign_in() {
  [ "$DRY" = 0 ] || return 0
  local who
  if ! who="$(npm whoami --registry "$REG" 2>/dev/null)"; then
    say "Not signed in to npm. Opening the browser."
    npm login --auth-type=web --registry "$REG"
    who="$(npm whoami --registry "$REG")" || die "npm sign-in did not work"
  fi
  say "Signed in to npm as $who"
}

if [ -z "$TGZ" ]; then
  URL="$(git remote get-url origin 2>/dev/null)" || die "run this from inside the repo, or give it a .tgz file"
  say "Getting the release from $URL"
  git clone -q --depth 1 --branch main "$URL" "$TMP/repo"
  cd "$TMP/repo"
  VERSION="$(node -p 'require("./package.json").version')"
  stop_if_published "$VERSION"
  # main can be ahead of the release, so build the tag and not whatever is newest
  git fetch -q --depth 1 origin "refs/tags/v$VERSION:refs/tags/v$VERSION" || die "main says $VERSION but there is no tag v$VERSION. Tag the release commit first."
  git checkout -q "v$VERSION"
  [ "$(node -p 'require("./package.json").version')" = "$VERSION" ] || die "tag v$VERSION holds a different version in package.json"
  sign_in
  say "Building $PKG $VERSION from tag v$VERSION ($(git rev-parse --short HEAD))"
  npm ci --no-audit --no-fund
  npm run check
  npm test
  npm pack --pack-destination "$TMP"
  TGZ="$TMP/$PKG-$VERSION.tgz"
fi

# Look inside the tarball: the right package, and the built folders are there.
mkdir "$TMP/look"
tar -xzf "$TGZ" -C "$TMP/look" package/package.json
FIELD() { node -e 'process.stdout.write(String(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))[process.argv[2]]))' "$TMP/look/package/package.json" "$1"; }
[ "$(FIELD name)" = "$PKG" ] || die "$TGZ is the package $(FIELD name), not $PKG"
VERSION="$(FIELD version)"
tar -tzf "$TGZ" > "$TMP/files"
for f in cli/chartreuse.mjs dist-node/ dist-web/ skill/ README.md LICENSE; do
  grep -q "^package/$f" "$TMP/files" || die "$TGZ has no $f"
done
stop_if_published "$VERSION"

if [ "$DRY" = 1 ]; then
  say "Dry run: $PKG $VERSION is ready ($(wc -l < "$TMP/files" | tr -d ' ') files). Nothing was published."
  exit 0
fi

sign_in
say "Publishing $PKG $VERSION. npm may open the browser for 2FA."
npm publish "$TGZ" --access public --registry "$REG"

# Don't wait here: npm can take several minutes to show a new version, and a silent wait looks like a hang.
say "Published $PKG $VERSION. You're done. npm can take 10 minutes to show it: https://www.npmjs.com/package/$PKG/v/$VERSION"
