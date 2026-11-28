#!/usr/bin/env bash
# Guided flashing of the Lily58 halves through the nice!nano UF2 bootloader. Run via `make flash`.
# Usage: scripts/flash.sh [both|left|right] [firmware-folder] (default: both)
# Default folder: the newest firmware/*/ with a layout.txt (from make build or make firmware).
set -euo pipefail

MOUNT=${NICENANO:-/Volumes/NICENANO}  # knob: point it at a folder to test without hardware
TIMEOUT=${FLASH_TIMEOUT:-120}         # seconds to wait for the drive after the reset
side=${1:-both}
dir=${2:-}

cd "$(dirname "$0")/.."
case $side in
  left | right) sides=("$side") ;;
  both) sides=(left right) ;;
  *) echo "SIDE must be left, right or both (got: $side)"; exit 1 ;;
esac

# Lists the builds (newest first) and sets $dir to the chosen one. Reads the choice from stdin;
# Enter or no input picks the newest.
choose_build() {
  local builds=() d i choice origin
  for d in $(ls -td firmware/*/ 2>/dev/null || true); do
    if [ -f "$d/layout.txt" ]; then builds+=("${d%/}"); fi
  done
  [ ${#builds[@]} -gt 0 ] || { echo "No firmware found: run make build or make firmware first."; exit 1; }
  echo "Builds (newest first):"
  for i in "${!builds[@]}"; do
    d=${builds[$i]}
    origin=$(grep -q '^run:' "$d/layout.txt" && echo CI || echo local)
    if grep -q '^dirty: yes' "$d/layout.txt"; then origin="$origin, dirty"; fi
    printf '  %d) %-34s %-14s %s  %-12s %s\n' $((i + 1)) "${d#firmware/}" \
      "$(sed -n 's/^layout: //p' "$d/layout.txt")" "$(sed -n 's/^commit: //p' "$d/layout.txt" | cut -c1-7)" \
      "$origin" "$(stat -f '%Sm' -t '%Y-%m-%d %H:%M' "$d")"
  done
  read -r -p "Select a build [1]: " choice || true
  choice=${choice:-1}
  if [[ ! $choice =~ ^[0-9]+$ ]] || ((choice < 1 || choice > ${#builds[@]})); then
    echo "Invalid choice: $choice (pick 1-${#builds[@]})"
    exit 1
  fi
  dir=${builds[$((choice - 1))]}
  echo
}

[ -n "$dir" ] || choose_build
[ -f "$dir/layout.txt" ] || { echo "Not a firmware folder (no layout.txt): $dir"; exit 1; }
for s in "${sides[@]}"; do
  [ -f "$dir/lily58_$s-nice_nano_v2-zmk.uf2" ] || { echo "Missing $dir/lily58_$s-nice_nano_v2-zmk.uf2"; exit 1; }
done

# $1: present|absent, $2: seconds. Polls the bootloader drive once per second.
wait_drive() {
  for ((i = 0; i < $2; i++)); do
    if [ "$1" = present ] && [ -d "$MOUNT" ]; then return 0; fi
    if [ "$1" = absent ] && [ ! -d "$MOUNT" ]; then return 0; fi
    sleep 1
  done
  return 1
}

flash_half() {
  local side=$1 n=$2 SIDE uf2
  SIDE=$(echo "$side" | tr '[:lower:]' '[:upper:]')
  uf2="$dir/lily58_$side-nice_nano_v2-zmk.uf2"
  echo
  echo "== $SIDE half ($n/${#sides[@]}) =="
  echo "Step 1/4    Disconnect the battery of the $SIDE half (unplug it or switch it off):"
  echo "            flashing with the battery connected can fail."
  if [ -d "$MOUNT" ]; then
    echo "Step 2-3    NICENANO is already mounted: assuming it is the $SIDE half."
  else
    echo "Step 2/4    Connect the $SIDE half by USB (a data cable, not charge-only)."
    echo "Step 3/4    Double-tap its reset button. Waiting for NICENANO... (Ctrl+C to cancel)"
    wait_drive present "$TIMEOUT" || {
      echo "            ✗ NICENANO did not appear within ${TIMEOUT}s. Check the cable and double-tap reset quickly."
      exit 1
    }
  fi
  echo "            ✓ NICENANO mounted ($(grep -m1 '^Board-ID' "$MOUNT/INFO_UF2.TXT" 2>/dev/null || echo 'Board-ID unknown'))"
  echo "Step 4/4    Copying $(basename "$uf2")..."
  # -X: macOS 14+ fails copying extended attributes to UF2 drives.
  cp -X "$uf2" "$MOUNT/" || echo "            ! cp reported an error (common if the board rebooted while writing)"
  if wait_drive absent 30; then
    echo "            ✓ Board rebooted: $SIDE half flashed. A 'disk not ejected' warning is normal."
  else
    echo "            ✗ NICENANO is still mounted after 30s: the copy may have failed. Run make flash again."
    exit 1
  fi
}

echo "Firmware: $dir"
sed 's/^/  /' "$dir/layout.txt"
echo "Halves:   ${sides[*]}"
n=0
for s in "${sides[@]}"; do
  n=$((n + 1))
  flash_half "$s" "$n"
done
echo
where=$([ "${#sides[@]}" = 2 ] && echo "both halves" || echo "the $side half")
echo "Done: $(sed -n 's/^layout: //p' "$dir/layout.txt") is on $where."
