#!/usr/bin/env bash
# Build the firmware locally with the same Docker image and steps as CI
# (zmkfirmware/zmk build-user-config.yml @ v0.3). Run via `make build`.
#
# Host side: names the output after the layout version of config/lily58.keymap and runs this
# same script inside the container with --inside. Zephyr, ZMK and modules are cached in the
# Docker volume `zmk-workspace`, so only the first build downloads them.
set -euo pipefail

IMAGE=zmkfirmware/zmk-build-arm:stable

if [ "${1:-}" = --inside ]; then
  cd /west
  [ -d .west ] || west init -l config
  west update --fetch-opt=--filter=tree:0
  west zephyr-export
  # One "board shield snippet" line per build.yaml entry (PyYAML ships with Zephyr's tooling).
  python3 -c '
import yaml
for t in yaml.safe_load(open("/build.yaml"))["include"]:
    print(t["board"], t.get("shield", "-"), t.get("snippet", "-"))
' | while read -r board shield snippet; do
    args=(-p -s zmk/app -d "build/$shield" -b "$board")
    [ "$snippet" = - ] || args+=(-S "$snippet")
    west build "${args[@]}" -- -DZMK_CONFIG=/west/config -DSHIELD="$shield"
    cp "build/$shield/zephyr/zmk.uf2" "/out/$shield-$board-zmk.uf2"
  done
  exit
fi

cd "$(dirname "$0")/.."
docker info > /dev/null 2>&1 || { echo "Docker is not running: start Docker Desktop and try again."; exit 1; }

# Buildable keymaps as "label<TAB>file": the working tree first (Enter keeps the old behaviour),
# then every saved version, base first, newest version first within a layout.
keymaps() {
  printf 'config\tconfig/lily58.keymap\n'
  local d f
  for d in layouts/base $(ls -d layouts/*/ 2>/dev/null | sed 's:/$::' | grep -vx layouts/base || true); do
    for f in $(ls -r "$d"/v*.keymap 2>/dev/null || true); do
      printf '%s-v%d\t%s\n' "${d#layouts/}" "$((10#$(basename "$f" .keymap | tr -d v)))" "$f"
    done
  done
}
labels=()
files=()
while IFS=$'\t' read -r label file; do labels+=("$label"); files+=("$file"); done < <(keymaps)

# Picks from LAYOUT ($1) or a numbered menu (choice read from stdin, Enter = 1); sets $idx.
pick=${1:-}
if [ -n "$pick" ]; then
  for i in "${!labels[@]}"; do [ "${labels[$i]}" = "$pick" ] && idx=$i; done
  [ -n "${idx:-}" ] || { echo "Unknown LAYOUT=$pick. Available: ${labels[*]}"; exit 1; }
else
  header='^// layout: .* \(([^)]*)\)(: (.*))?$'
  echo "Layouts:"
  for i in "${!labels[@]}"; do
    if [ "${labels[$i]}" = config ]; then
      desc="working tree, matches $(node web/which-layout.js < config/lily58.keymap)"
    elif [[ $(head -1 "${files[$i]}") =~ $header ]]; then
      desc="${BASH_REMATCH[1]}  ${BASH_REMATCH[3]}"
    else
      desc="(read-only base snapshot)"
    fi
    printf '  %d) %-24s %s\n' $((i + 1)) "${labels[$i]}" "$desc"
  done
  read -r -p "Select a layout to build [1]: " n || true
  n=${n:-1}
  if [[ ! $n =~ ^[0-9]+$ ]] || ((n < 1 || n > ${#labels[@]})); then
    echo "Invalid choice: $n (pick 1-${#labels[@]})"
    exit 1
  fi
  idx=$((n - 1))
  echo
fi

src=${files[$idx]}
if [ "${labels[$idx]}" = config ]; then
  layout=$(node web/which-layout.js < config/lily58.keymap)
  watched=(config build.yaml)
else
  layout=${labels[$idx]}
  watched=(config/lily58.conf config/west.yml build.yaml) # the keymap comes from the saved version
fi
sha=$(git rev-parse --short HEAD)
dirty=no
if [ -n "$(git status --porcelain -- "${watched[@]}")" ]; then dirty=yes; sha="$sha-dirty"; fi
out="firmware/$layout-local-$sha"
echo "Building $layout from $src"

# Stage config/ with the chosen keymap, and build into a temporary folder moved into place only on
# success, so a failed build never leaves (or keeps) firmware under a name that looks valid.
mkdir -p firmware
cfg=$(mktemp -d firmware/.cfg-XXXXXX)
tmp=$(mktemp -d firmware/.build-XXXXXX)
trap 'rm -rf "$tmp" "$cfg"' EXIT
cp config/* "$cfg/"
cp "$src" "$cfg/lily58.keymap"

docker run --rm \
  -v zmk-workspace:/west \
  -v "$PWD/$cfg:/west/config:ro" \
  -v "$PWD/build.yaml:/build.yaml:ro" \
  -v "$PWD/scripts:/scripts:ro" \
  -v "$PWD/$tmp:/out" \
  "$IMAGE" /scripts/build-local.sh --inside

printf 'layout: %s\nsource: %s\ncommit: %s\nbuild: local docker (%s)\ndirty: %s\n' \
  "$layout" "$src" "$(git rev-parse HEAD)" "$IMAGE" "$dirty" > "$tmp/layout.txt"
rm -rf "$out"
mv "$tmp" "$out"
echo "Built $layout ($sha) into $out/. Flash it with: make flash"
