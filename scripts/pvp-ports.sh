# Shared by the two local scripts. A custom API port isolates both the
# Creator import cache and the built client from an existing preview.
base=${PVP_BASE_PORT:-18191}
case "$base" in *[!0-9]*|0*) echo "Invalid PVP_BASE_PORT" >&2; exit 1;; esac
if [ "$base" -lt 1024 ] || [ "$base" -gt 65533 ]; then echo "Invalid PVP_BASE_PORT" >&2; exit 1; fi
first=$((base+1))
second=$((base+2))
out="$root/build/pvp-preview${PVP_BASE_PORT:+-$base}"

# Keep fd 9 open for the lifetime of a build or preview. The OS releases
# the lock even when the process is killed without running its traps.
lock_output() {
    if [ -L "$root/build" ] || [ -L "$out" ]; then
        echo "Refusing a symlinked preview directory: $out" >&2
        exit 1
    fi
    mkdir -p "$out"
    exec 9>>"$out/.pvp.lock"
    python3 - "$out" <<'PY'
import fcntl, sys
try:
    fcntl.flock(9, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    sys.exit("Preview already in use: " + sys.argv[1])
PY
}
