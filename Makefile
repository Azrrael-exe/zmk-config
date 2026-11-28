.PHONY: ui firmware build

REF ?= HEAD

# Layout editor at http://127.0.0.1:8058/ (override the port: make ui PORT=9000)
ui:
	node web/server.js

# Compile the working tree locally with Docker (same image as CI) into
# firmware/<layout>-v<N>-local-<sha>[-dirty]/. Needs Docker running; the first build downloads
# the image and Zephyr (several minutes), later builds reuse the zmk-workspace volume.
build:
	scripts/build-local.sh

# Download the CI firmware of REF (default HEAD) into firmware/<layout>-v<N>-<sha>/, named after
# the saved layout version its config/lily58.keymap matches (or unversioned-<sha>).
firmware:
	@sha=$$(git rev-parse --verify --quiet "$(REF)^{commit}") || { echo "Unknown commit: $(REF)"; exit 1; }; \
	short=$$(git rev-parse --short "$$sha"); \
	id=$$(gh run list --commit "$$sha" --status success --limit 1 --json databaseId -q '.[].databaseId') || exit 1; \
	if [ -z "$$id" ]; then echo "No successful CI run for $$short: push it and wait for CI to finish."; exit 1; fi; \
	url=$$(gh run view "$$id" --json url -q .url) || exit 1; \
	layout=$$(git show "$$sha:config/lily58.keymap" | node web/which-layout.js) || exit 1; \
	dir="firmware/$$layout-$$short"; \
	gh run download "$$id" --name firmware --dir "$$dir" || exit 1; \
	printf 'layout: %s\ncommit: %s\nrun: %s\n' "$$layout" "$$sha" "$$url" > "$$dir/layout.txt"; \
	echo "Downloaded $$layout ($$short) to $$dir/. Flash lily58_left-nice_nano_v2-zmk.uf2 on the left half."
