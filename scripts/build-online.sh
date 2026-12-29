#!/bin/sh
# Build the checked-out web client with same-origin API and chat endpoints.
set -eu
cd "$(dirname "$0")/.."
out=${1:-"$PWD/build/online"}
mkdir -p "$out"
out=$(cd "$out" && pwd -P)
if [ -e "$out/web-mobile" ]; then echo "Choose an output directory without web-mobile" >&2; exit 1; fi
stage=$(mktemp -d "$out/.online.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
trap 'exit 1' HUP INT TERM
work="$stage/source"
mkdir -p "$work/packages"
git ls-files -co --exclude-standard -z -- assets settings project.json tsconfig.json > "$stage/files"
rsync -a --from0 --files-from="$stage/files" ./ "$work/"
cp builder.example.json "$work/settings/builder.json"
net="$work/assets/scripts/app/net/CloudCommand.ts"
sed 's|"http://127.0.0.1:18080/api/v1"|window.location.origin + "/api/v1"|' "$net" > "$net.tmp"
mv "$net.tmp" "$net"
grep -Fq 'apiBase = window.location.origin + "/api/v1"' "$net"
# The account reset epoch belongs to the local development database only.
# Keep browser saves on release builds, including devices with no epoch marker.
reset="$work/assets/scripts/app/manager/ProgressReset.ts"
test -f "$reset"
printf '%s\n' 'export function resetOldProgress(_storage: unknown, _index: unknown) {}' > "$reset"
"${PYTHON:-python3}" "$PWD/scripts/web-pack.py" pack "$work"
creator=${CREATOR:-/Applications/CocosCreator.app/Contents/MacOS/CocosCreator}
code=0
"$creator" --path "$work" --build "platform=web-mobile;buildPath=$stage;debug=false;md5Cache=true;sourceMaps=false" >"$out/build.log" 2>&1 || code=$?
if [ "$code" != 0 ] && [ "$code" != 36 ]; then tail -40 "$out/build.log"; exit "$code"; fi
test -s "$stage/web-mobile/index.html"
grep -Fq 'location.origin' "$stage/web-mobile/assets/main/"index*.js
grep -Fq '/api/v1' "$stage/web-mobile/assets/main/"index*.js
if grep -Fq 'modu.progress.reset' "$stage/web-mobile/assets/main/"index*.js; then
    echo "Development progress reset present in online build" >&2
    exit 1
fi
node scripts/turn-textures.cjs "$work/assets/resources" "$stage/web-mobile"
"${PYTHON:-python3}" "$PWD/scripts/web-pack.py" compress "$stage/web-mobile"
mv "$stage/web-mobile" "$out/"
echo "Built $out/web-mobile"
