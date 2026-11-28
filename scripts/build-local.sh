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

sha=$(git rev-parse --short HEAD)
dirty=no
if [ -n "$(git status --porcelain -- config build.yaml)" ]; then dirty=yes; sha="$sha-dirty"; fi
layout=$(node web/which-layout.js < config/lily58.keymap)
out="firmware/$layout-local-$sha"

# Build into a temporary folder and move it into place only on success, so a failed build never
# leaves (or keeps) firmware under a name that looks valid.
mkdir -p firmware
tmp=$(mktemp -d firmware/.build-XXXXXX)
trap 'rm -rf "$tmp"' EXIT

docker run --rm \
  -v zmk-workspace:/west \
  -v "$PWD/config:/west/config:ro" \
  -v "$PWD/build.yaml:/build.yaml:ro" \
  -v "$PWD/scripts:/scripts:ro" \
  -v "$PWD/$tmp:/out" \
  "$IMAGE" /scripts/build-local.sh --inside

printf 'layout: %s\ncommit: %s\nbuild: local docker (%s)\ndirty: %s\n' \
  "$layout" "$(git rev-parse HEAD)" "$IMAGE" "$dirty" > "$tmp/layout.txt"
rm -rf "$out"
mv "$tmp" "$out"
echo "Built $layout ($sha) into $out/. Flash lily58_left-nice_nano_v2-zmk.uf2 on the left half."
