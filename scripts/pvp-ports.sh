# Shared by the two local scripts. A custom API port isolates both the
# Creator import cache and the built client from an existing preview.
base=${PVP_BASE_PORT:-18191}
case "$base" in *[!0-9]*|0*) echo "Invalid PVP_BASE_PORT" >&2; exit 1;; esac
if [ "$base" -lt 1024 ] || [ "$base" -gt 65533 ]; then echo "Invalid PVP_BASE_PORT" >&2; exit 1; fi
first=$((base+1))
second=$((base+2))
out="$root/build/pvp-preview${PVP_BASE_PORT:+-$base}"
