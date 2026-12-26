#!/bin/sh
# An isolated copy keeps Creator's imported assets and editor writes out of
# the shared source tree. Only the copy points to the disposable test server.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd -P)
. "$root/scripts/pvp-ports.sh"
mkdir -p "$out"
work="$out/source"
mkdir -p "$work"
cd "$root"
for dir in assets settings packages; do
    mkdir -p "$work/$dir"
    rsync -a --delete "$dir/" "$work/$dir/"
done
cp project.json tsconfig.json "$work/"
if [ ! -f "$work/settings/builder.json" ]; then cp builder.example.json "$work/settings/builder.json"; fi
sed -i '' "s|http://127.0.0.1:18080/api/v1|http://127.0.0.1:$base/api/v1|g" "$work/assets/scripts/app/net/CloudCommand.ts"
grep -q "127.0.0.1:$base/api/v1" "$work/assets/scripts/app/net/CloudCommand.ts"
creator=${CREATOR:-/Applications/CocosCreator.app/Contents/MacOS/CocosCreator}
status=0
"$creator" --path "$work" --build "platform=web-mobile;buildPath=$out;debug=true;md5Cache=false;sourceMaps=false" >"$out/build.log" 2>&1 || status=$?
if [ "$status" != 0 ] && [ "$status" != 36 ]; then tail -60 "$out/build.log"; exit "$status"; fi
grep -q "127.0.0.1:$base/api/v1" "$out/web-mobile/assets/main/index.js"
echo "Built $out/web-mobile"
