#!/bin/sh
# Two ports give the same browser independent account prefill storage.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd -P)
. "$root/scripts/pvp-ports.sh"
cd "$root/../due-server"
for port in "$base" "$first" "$second"; do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null; then
        echo "Preview port $port is already in use." >&2
        exit 1
    fi
done
if [ "${1:-}" != --built ]; then "$root/scripts/pvp-build.sh"; fi
lock_output
client="$out/web-mobile"
test -s "$client/index.html"
grep -q "127.0.0.1:$base/api/v1" "$client/assets/main/index.js"
export DUE_ETC="$PWD/etc"
export TAF_ADDR=127.0.0.1:$base TAF_MYSQL_PORT=0 TAF_REDIS_PORT=0
export TAF_ORIGINS=http://127.0.0.1:$first,http://127.0.0.1:$second
export TAF_REDIS_PASSWORD="$(openssl rand -hex 24)"
export TAF_DB_PASSWORD="$(openssl rand -hex 24)"
project="taf-pvp-$(openssl rand -hex 8)"
work=$(mktemp -d)
jobs=""
cleanup(){
    trap - EXIT INT TERM
    for pid in $jobs; do kill -TERM "$pid" 2>/dev/null || true; done
    wait || true
    docker compose -p "$project" down --volumes
    rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 0' INT TERM
go build -o "$work/taf" ./web
mkdir "$work/run"
docker compose -p "$project" up -d --wait mysql redis
TAF_DB_ADDR=$(docker compose -p "$project" port mysql 3306)
TAF_REDIS_ADDR=$(docker compose -p "$project" port redis 6379)
test -n "$TAF_DB_ADDR" && test -n "$TAF_REDIS_ADDR" || exit 1
export TAF_DB_ADDR TAF_REDIS_ADDR
(cd "$work" && exec ./taf) &
api=$!
jobs="$api"
for i in $(seq 1 40); do
    if curl -fsS "http://$TAF_ADDR/healthz" >/dev/null 2>&1; then break; fi
    kill -0 "$api"
    sleep .5
done
curl -fsS "http://$TAF_ADDR/healthz"
for port in "$first" "$second"; do
    python3 -m http.server "$port" --bind 127.0.0.1 --directory "$client" >"$out/client-$port.log" 2>&1 &
    jobs="$jobs $!"
    echo "  http://127.0.0.1:$port/"
done
echo "Session $$ · $project. Ctrl+C removes only this preview's data."
wait "$api"
