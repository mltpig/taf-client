#!/bin/sh
# Use only with a disposable local scripts/pvp-preview.sh stack, never a live DB.
# Each test owns fresh guest identities. Keep the two PvP matching runs serial.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd -P)
cd "$root"
: "${PVP_BASE_PORT:?Set the API port of your isolated preview}"
. "$root/scripts/pvp-ports.sh"
server="$root/../due-server"
grep -q "127.0.0.1:$base/api/v1" "$out/web-mobile/assets/main/index.js"
curl -fsS --noproxy '*' "http://127.0.0.1:$base/healthz" >/dev/null
export BRUSH_URL="http://127.0.0.1:$first/" JADE_API="http://127.0.0.1:$base/api/v1"
results="$out/journey"
mkdir -p "$results"
unset BRUSH_SIZE JADE_SIX JADE_DEFER JADE_STORY PRACTICE_VARIANT SHANHAI_LAST SHANHAI_ALL SHANHAI_BALANCE
check(){
    name=$1; shift
    echo "Running $name"
    if BRUSH_OUT="$results/$name" "$@" >"$results/$name.log" 2>&1; then
        echo "PASS $name"
    else
        tail -25 "$results/$name.log"
        echo "FAIL $name" >&2
        return 1
    fi
}
campaign(){
    check resume node test/story-onboarding.cjs --restore
    check six-stages node test/story-onboarding.cjs
    check formation node test/formation-copy-web.cjs
    check route-a env SHANHAI_BALANCE=1 BRUSH_SIZE=667x375 node test/shanhai-web.cjs
    check route-b env SHANHAI_BALANCE=2 BRUSH_SIZE=844x390 node test/shanhai-web.cjs
}
reports(){
    check review node test/story-practice-web.cjs
    check reverse env PRACTICE_VARIANT=reverse BRUSH_SIZE=667x375 node test/story-practice-web.cjs
    check loss env PRACTICE_VARIANT=loss BRUSH_SIZE=844x390 node test/story-practice-web.cjs
    check ward env PRACTICE_VARIANT=ward BRUSH_SIZE=667x375 node test/story-practice-web.cjs
}
hunt(){
    check first-set env JADE_STORY=1 JADE_DEFER=1 node test/jade-journey.cjs
    check rematch node test/jade-rematch.cjs
    check six-piece env JADE_SIX=1 node test/jade-journey.cjs
}
arena(){
    check two-guests python3 -B "$server/test/journey/duel.py" "http://127.0.0.1:$base" --timeout
    check arena-entry node test/arena-online.cjs --detour
    check matchmaking node test/arena-online.cjs
    check human-clock node test/story-onboarding.cjs --clock
}
side(){
    check home env BRUSH_SIZE=844x390 node test/home-ui-web.cjs
    check offline node test/brush-icons-web.cjs
}
journey(){
    check api node "$server/test/journey/journey-http.mjs" "$JADE_API" --full-pause --defer
}
case "${1:-all}" in
    all) journey; campaign; reports; hunt; arena; side ;;
    journey|campaign|reports|hunt|arena|side) "$1" ;;
    *) echo "Use all, journey, campaign, reports, hunt, arena or side." >&2;exit 2 ;;
esac
