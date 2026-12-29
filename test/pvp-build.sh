#!/bin/sh
# Run the real build scripts with a tiny Creator stand-in, isolated from build/.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd -P)
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT
cd "$fixture"
mkdir -p scripts assets/scripts/app/net packages settings
cp "$root"/scripts/pvp-*.sh "$root"/scripts/pvp-publish.py scripts/
touch project.json tsconfig.json builder.example.json
echo 'http://127.0.0.1:18080/api/v1' >assets/scripts/app/net/CloudCommand.ts
export CREATOR="$fixture/creator"
cat >"$CREATOR" <<'FAKE'
#!/bin/sh
set -eu
work=$2
out=${4#*buildPath=}
web=${out%%;*}/web-mobile
mkdir -p "$web/assets/main" "$work/library" "$work/temp"
echo built >"$web/index.html"
cp "$work/assets/scripts/app/net/CloudCommand.ts" "$web/assets/main/index.js"
if [ "${FAIL_BUILD:-}" = yes ]; then exit 1; fi
FAKE
chmod +x "$CREATOR"
build() { PVP_BASE_PORT=$1 sh scripts/pvp-build.sh; }
build 18001
sample=build/pvp-preview-18001
echo preserved >"$sample/notes.log"
echo previous >"$sample/web-mobile/index.html"
if (export FAIL_BUILD=yes; build 18001); then exit 1; fi
grep -q previous "$sample/web-mobile/index.html"
grep -q 18080 assets/scripts/app/net/CloudCommand.ts
test -z "$(find build -name '.build.*' -print)"
mkdir -p build/pvp-preview-18000/web-mobile
touch build/pvp-preview-18000/web-mobile/index.html build/pvp-preview-18000/.pvp.lock
ln -s "$fixture/$sample" build/pvp-preview-18999
(
    root=$fixture
    PVP_BASE_PORT=18001
    . ./scripts/pvp-ports.sh
    lock_output
    if build 18001; then exit 1; fi
    build 18002
    build 18003
    test -f "$sample/web-mobile/index.html"
)
build 18004
test ! -e "$sample/web-mobile"
test -s "$sample/notes.log"
test -f build/pvp-preview-18000/web-mobile/index.html
test ! -e build/pvp-preview-18002/web-mobile
test -s build/pvp-preview-18003/web-mobile/index.html
test -s build/pvp-preview-18004/web-mobile/index.html
test -L build/pvp-preview-18999
echo "Preview cleanup checks passed"
