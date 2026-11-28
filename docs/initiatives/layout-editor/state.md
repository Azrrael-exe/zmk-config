# Layout editor: agreement, decisions and current state

Small initiative: agreement, reuse plan, decision journal and checkpoint live in this one file.

## Agreement

- **Initiative ID:** layout-editor
- **Spec:** [specs/2026-11-27-layout-editor.md](../../../specs/2026-11-27-layout-editor.md),
  approved by the user in session on 2026-11-27.
- **Work type:** feature. **Maturity:** exploration → demo (local tool for one user).
- **Execution mode:** staged, one architecture layer per stage; the user reviews each stage
  before the next starts.
- **Stages:**
  1. Core: keymap parse/serialise and layer operations, with unit tests.
  2. Server: local HTTP server, file read/write, variant name validation.
  3. UI: graphical editor in the browser.
  4. End to end: apply a change, push, CI build, flash (AC-11).
  5. (Iteration 2) Core + server: versioned layouts API, with unit tests.
  6. (Iteration 2) UI: layout dropdown, independent drafts, history, Apply from versions.
- **Protected boundaries:** `lily58.conf`, `build.yaml`, `west.yml`, CI workflow are not
  touched. `config/lily58.keymap` is only written by the user pressing Apply, or in stage 4.
- **Authorized:** writing the spec and this record; implementing each stage after its plan
  is approved. **Needs further approval:** every commit, any push (stage 4), new dependencies.
- **Consultation triggers:** scope change, a spec AC that cannot be met as written.
- **Delivery condition:** every AC passed with recorded evidence.
- **Stopping:** end of each stage; two repair attempts on the same failure without progress.

## Reuse

| Need | Decision | Reference |
|---|---|---|
| Firmware build | Reuse as is | `.github/workflows/build.yml` (ZMK `build-user-config`) |
| Key position map | Reuse | README "Key positions" |
| Keymap format | Reuse; variants are full `.keymap` files, no new format | `config/lily58.keymap` |
| Parser, server, UI | Create; nothing exists in the repo | — |

Regression boundary: `config/lily58.keymap` must still build in CI after an Apply (AC-9, AC-10, AC-11).

## Decisions

- **DEC-1 (accepted 2026-11-27, approved with the stage 1 plan).** Context: layer edits
  happen in the browser; a Python core would mean a round trip per edit or duplicated
  reference logic in JS. Choice: Node stdlib server + one ES module `web/keymap.js` used
  by browser and tests. Rejected: Python core; Python server + JS core (two runtimes).
  Consequence: Node is required to run the app; spec In scope/AC-1/Constraints revised.
- **DEC-2 (accepted 2026-11-27).** Layer nodes are regenerated, not edited in place: node
  name `<define lowercased>_layer`, bindings aligned on a 14-column grid of the physical
  layout. Consequence: comments inside `keymap { }` are lost; first Apply reformats bindings.
- **DEC-3 (accepted 2026-11-27, iteration 2).** Versions are immutable files
  `layouts/<name>/vNNN.keymap` whose first line is `// layout: <name> vN (date): note`; no
  separate index. "Applied" is computed by the server by byte comparison of
  `config/lily58.keymap` with every version. Rejected: git commits per save (app writing
  commits), a JSON index (second file to keep in sync).
- **DEC-5 (accepted 2026-11-27, iteration 3, with the stage 7 plan).** `base` is a frozen
  snapshot (`layouts/base/v001.keymap`, exact copy of the keymap, no header) created at server
  start if missing, read-only on server (403) and UI. Rejected: a live view of the keymap file
  (changes on every Apply, so nothing to go back to). Supersedes the Keyboard view of stage 6
  and removes `GET /api/keymap`. When several versions are byte-identical to the keymap, the
  first listed (base) is reported as applied.
- **DEC-4 (accepted 2026-11-27, iteration 2).** API: `/api/variants` and `PUT /api/keymap`
  are removed; replaced by `GET /api/layouts`, `GET /api/layouts/<name>/<v>`,
  `POST /api/layouts/<name>` (server assigns the next version) and `POST /api/apply`
  (copies a version file to `config/lily58.keymap`). Consequence: only saved versions can
  reach the keyboard file. Supersedes the variant routes of stage 2.

## Current technical view

- `web/keymap.js`: `parse`, `serialize`, `addLayer`, `renameLayer`, `deleteLayer`,
  `layerRefs`, `keymapSpan`. Pure functions, no dependencies. Known limits are marked with
  `ponytail:` comments (numeric layer refs, other small numeric defines, braces in comments).
- `web/server.js`: `node web/server.js` (PORT env, default 8058), listens on 127.0.0.1.
  `createServer(root)` exported for tests. Contract (bodies are raw keymap text):

  | Route | Result |
  |---|---|
  | `GET /`, `GET /keymap.js` | static files from `web/` (exact whitelist) |
  | `GET /api/keymap` / `PUT /api/keymap` | read / Apply `config/lily58.keymap` |
  | `GET /api/variants` | JSON array of names in `layouts/*.keymap` |
  | `GET` / `PUT /api/variants/<name>` | read / write `layouts/<name>.keymap`; name `[A-Za-z0-9_-]+` else 400 |

  PUT bodies must pass `parse()` (400 with its message, file untouched). Host must be
  `127.0.0.1:<port>` or `localhost:<port>` (403 otherwise). Unknown routes → 404.
  Iteration 2 routes (stage 5). Stage 6 removed `/api/variants*` and `PUT /api/keymap`: the only
  writer of `config/lily58.keymap` is now `POST /api/apply`; `GET /api/keymap` stays.

  | Route | Result |
  |---|---|
  | `GET /api/layouts` | `{ layouts: [{ name, versions: [{ version, date, note }] }], applied: { name, version } \| null }` |
  | `GET /api/layouts/<name>/<version>` | version file text |
  | `POST /api/layouts/<name>` `{ text, note?, create? }` | next version `layouts/<name>/vNNN.keymap` with header; 201 `{ version, text }`; 409 if `create` and exists; 400 if `text` does not parse |
  | `POST /api/apply` `{ name, version }` | copies the version file onto `config/lily58.keymap`; 204; 404 if missing |

  POST bodies must be `application/json` (415) and a present `Origin` must match the host (403):
  a cross-site `text/plain` POST is a simple request that would skip CORS preflight.
- `web/keymap.js` also has `withHeader` / `readHeader` for the version header line.
- `web/index.html`: single page, inline CSS + module script importing `/keymap.js`. Draws the
  keys from `GRID` (exported by `keymap.js`), one `render()` rebuilds the DOM from state.
  Picker = native `<datalist>` (136 options incl. `&mo <layer>`); swap = native drag and drop;
  layer ops call `addLayer`/`renameLayer`/`deleteLayer`; files go through the stage 2 API.
  `confirm()` only when opening over unsaved edits or overwriting a variant.
- Run the app: `node web/server.js`, open `http://127.0.0.1:8058/`.
- Run tests: `node --test web/*.test.js` (Node 25 does not accept a directory argument).

## Checkpoint (2026-11-27)

| Stage | Status | ACs | Evidence |
|---|---|---|---|
| 1 Core | completed (commit `b506df3`) | 5, 6, 7, 9, 10 (logic level) | `node --test web/*.test.js`: 8 pass, 0 fail (Node v25.9.0, `b506df3`) |
| 2 Server | completed (`abf0815`) | 8 (server side), 9 (write path) | `node --test web/*.test.js`: 14 pass, 0 fail; manual `curl` smoke: `/api/keymap` 200, `/api/variants` 200 `[]` |
| 3 UI | completed (`4b5bbbc`) | 1, 2, 3, 4, 5, 6, 7, 8, 9, 12 | Manual run in Chrome (driven by Claude) against a server rooted at a scratch copy of the repo, 2026-11-27, see below. Unit tests 14 pass. |
| 4 End to end | CI passed; flash pending (user) | 11 | see "Stage 4 evidence" |

### Stage 3 manual evidence (Chrome, uncommitted tree on `329c2f8`)

| AC | Observation | Status |
|---|---|---|
| AC-1 | 58 keys in README layout, QWERTY labels | passed |
| AC-2 | LOWER tab shows F-keys/symbols, `▽` for `&trans`, `✗` for `&none` | passed |
| AC-3 | `&mt LSHFT A` set on key 0 and shown; `kp A` rejected with message, typed text kept (after fix); picker has 136 options. Choosing from the native datalist dropdown itself not exercised | passed |
| AC-4 | Dragging Q onto W swapped them on QWERTY only | passed |
| AC-5 | Add `NAV` → new tab, 58 `▽` | passed |
| AC-6 | Rename LOWER→SYM: file has `#define SYM 1`, `if-layers = <SYM RAISE>`, `sym_layer`, `display-name = "SYM"`, `&mo SYM` | passed |
| AC-7 | Delete SYM refused: "QWERTY key 52; line 21: if-layers = <SYM RAISE>"; delete NAV allowed | passed |
| AC-8 | Save `gaming` → `layouts/gaming.keymap`, listed, reopened; bad names covered by server tests | passed |
| AC-9 | Apply wrote the copy's `config/lily58.keymap`; `diff` with original: outside bindings only the rename lines changed; variant byte-identical to applied file | passed |
| AC-12 | Reload and tab close were both blocked by the leave-page prompt while dirty; synthetic `beforeunload` cancelled | passed |

- Bug found and fixed during the run: a refused binding reset the input to the old value.
- Real `config/lily58.keymap` untouched (`git status`).

### Stage 4 evidence (AC-11)

- Change made in the editor against the real repo: ADJUST key 13 `&none` → `&kp A`, applied.
  Semantic diff (parse before/after): only that binding changed; rest of the diff is DEC-2 alignment.
- Commit `b16df65` pushed to `origin/feat/layout-editor` (push approved by the user in session).
- CI run 46085362018 on `b16df65`: success for left (studio-rpc-usb-uart), right, settings_reset
  and artifact merge. https://github.com/Azrrael-exe/zmk-config/actions/runs/46085362018
- Firmware downloaded to `firmware/b16df65/` (git-ignored).
- Flash + typing test: **unverified**, needs the user: flash
  `firmware/b16df65/lily58_left-nice_nano_v2-zmk.uf2` on the left half, hold LOWER+RAISE,
  press the key under Q → expect `a`. If nothing changes, ZMK Studio settings may override
  the file (README: *Restore Stock Settings*).
- Push note: `~/.gitconfig` credential helper points to a missing nix `gh`; the push used a
  one-off `-c credential...helper=!/opt/homebrew/bin/gh auth git-credential`. Config not changed.
- AC-10 passed by unit test (round trip of the real keymap).
- No project check command exists (`.harness/check.sh`, `.claude/check.sh`, `just`, `make`).
- Code reference: branch `feat/layout-editor`, pushed at `b16df65`; this record committed locally after it.
- Next action: user flashes the left half and confirms AC-11; then decide on a PR to main.

## Iteration 2 (2026-11-27)

- Prior delivery: stages 1-4 on `feat/layout-editor` (pushed `b16df65`, record `59c1554`);
  AC-11 flash still pending with the user.
- Feedback F-1 (user, in session): "each layout as a separate tab chosen from a dropdown; each
  layout must have its own versioning". Classified **new requirement**. Interview answers:
  independent drafts per layout; versions as files with optional note; Keyboard read-only,
  Apply only from versions.
- Disposition: spec Iteration 2 approved in session ("Procede"); AC-8, AC-9 superseded by
  AC-13..AC-19; DEC-3, DEC-4 recorded. Evidence for AC-8/AC-9 stays valid for the stage 3
  snapshot (`4b5bbbc`) only.
- Stage 5 (core + server): completed, awaiting review. `node --test web/*.test.js`: 19 pass,
  0 fail (Node v25.9.0, uncommitted on `59c1554`). Server side of AC-15, 16, 17, 19 covered.
  Added during implementation: Origin + JSON content-type guard (POST would otherwise be
  open to cross-site simple requests).
- Stage 5 committed (`450444d`).
- Stage 6 (UI): completed, awaiting review. `web/index.html` keeps one in-memory draft per
  layout (`Map`), a read-only Keyboard document, layout dropdown with `•` for dirty drafts,
  history select, New layout / Save version / Apply. Tests: `node --test web/*.test.js` 17 pass
  (3 tests of superseded AC-8/AC-9 routes replaced by one asserting those routes are 404), also
  17 pass with `TZ=Pacific/Kiritimati`.
- Stage 6 manual evidence (Chrome driven by Claude, server rooted at a scratch copy, uncommitted
  on `1234c5a`, 2026-11-27):

  | AC | Observation | Status |
  |---|---|---|
  | AC-13 | Dropdown: `Keyboard — …`, `gaming`, `work`; first open of a layout loads its latest version | passed |
  | AC-14 | Edited work (ESC→F13), switched to gaming (ESC→F14), back to work: F13 kept; `gaming •`, `work •`; no file written | passed |
  | AC-15 | Keyboard: edit controls disabled, keys not draggable, "not from a saved version"; after Apply "applied: work v3" | passed |
  | AC-16 | `gaming` and `work` created → `layouts/<name>/v001.keymap`; second `gaming` → "layout gaming already exists" | passed |
  | AC-17 | Save with note → `work v2`, header `// layout: work v2 (…): esc to f13`; v001 checksum unchanged | passed |
  | AC-18 | History lists v2 (note) and v1; opened v1, edited Q→F15, result became v3 (F15, no F13) | passed |
  | AC-19 | Apply with unsaved edits saved v3 first; scratch `config/lily58.keymap` byte-identical to `work/v003.keymap` | passed |
  | AC-12 | Synthetic `beforeunload` cancelled while `gaming` dirty | passed |

- Bug found and fixed: version dates used UTC (`toISOString`), showing tomorrow in the evening;
  now local date (`toLocaleDateString('sv-SE')`), test oracle built from local date parts.
- Stage 6 review: user ran it locally (`node web/server.js`) and gave iteration 3 feedback.

## Iteration 3 (2026-11-27)

- Feedback F-2 (split halves, new requirement) and F-3 (frozen read-only base, changed
  requirement) from the user while testing stage 6. Spec Iteration 3: AC-13 → AC-20,
  AC-15 → AC-21 + AC-22, new AC-23. DEC-5.
- Stage 7: server `ensureBase` (called before `listen`), `POST /api/layouts/base` 403, base
  listed first, `GET /api/keymap` removed; page opens on `base`, read-only controls, applied
  line, spacer column between halves. Tests: `node --test web/*.test.js` 19 pass.
- Stage 7 manual evidence (Chrome, scratch copy, uncommitted on `1234c5a`):

  | AC | Observation | Status |
  |---|---|---|
  | AC-20 | Page opens on `base (read-only)`, listed first | passed |
  | AC-21 | Edit/layer/Save disabled, keys not draggable; server test: 403 and snapshot never rewritten | passed |
  | AC-22 | Line shows `applied base v1`; after applying `test v2` shows `applied test v2`; applying `base` restored the keymap byte for byte (`cmp`) | passed |
  | AC-23 | 59 px gap between keys 42 and 43; thumbs split 4/4 | passed |
  | AC-16 | `test` created from base → v001 | passed |

- Real repo: server restarted; `layouts/base/v001.keymap` created, equal to `config/lily58.keymap`
  (`b16df65`). `layouts/WOW/` was created by the user while testing; it is left alone.
- Next action: user reviews stages 6–7 and decides on committing (and on committing `layouts/`);
  AC-11 flash still pending.

## UI redesign (2026-11-27)

- Request (user, in session): "more modern and sophisticated, keeping it minimal". Presentation
  only, no AC changes; plan approved in session.
- `web/index.html`: CSS custom properties with `light-dark()` (follows OS theme), keycaps with
  depth, layer keys tinted, `&trans`/`&none` dashed, segmented layer tabs, Lily58 column stagger
  and thumb arc (visual offsets only), history moved next to the layout name, status line green
  only for writes. Same element ids; `keymap.js` and server untouched.
- Evidence (Chrome, scratch copy, dark and light screenshots): created `smoke` from base, ESC→F13,
  drag Q↔W, add NAV, rename to FN, delete FN, delete LOWER refused (error), save v2 with note,
  apply → scratch keymap byte-identical to `smoke/v002.keymap`. `node --test web/*.test.js`: 19 pass.
- Follow-up (user, in session): "Apply to keyboard" renamed **"Set as config keymap"** (it only
  writes `config/lily58.keymap`; build and flash stay manual). AC-19 meaning unchanged.
  Native `title` tooltips on every control, key and layer tab. Evidence: all 17 static/dynamic
  titles present (JS check), key/badge titles switch between read-only and editable, button on a
  scratch copy → keymap byte-identical to `tip/v002.keymap`. Tests 19 pass.

## Iteration 4 (2026-11-27): firmware → layout version

- Feedback F-4 (user): know which layout a compiled firmware corresponds to; chosen "at download
  time". New AC-24 in the spec.
- Changes: `findVersion(root, text)` extracted in `web/server.js` (also used by `GET /api/layouts`),
  `web/which-layout.js` CLI, `make firmware [REF=<commit>]`.
- Evidence: `node --test web/*.test.js` 20 pass (new `findVersion` test). `make firmware` on
  unpushed `9669318` → "No successful CI run for 9669318…", exit 2, nothing downloaded.
  `REF=nope` → "Unknown commit". `make firmware REF=b16df65` → `firmware/base-v1-b16df65/` with the
  3 `.uf2` and `layout.txt` (layout base-v1, commit, run 46085362018); left `.uf2` identical to
  `firmware/b16df65/`.

## Iteration 5 (2026-11-27): local builds with Docker

- Feedback F-5 (user): build locally without GitHub; chosen Docker. New AC-25 in the spec.
- Changes: `scripts/build-local.sh` (host side + `--inside` container side mirroring ZMK v0.3
  `build-user-config.yml`: `west init -l config`, `west update`, `west zephyr-export`, `west build`
  per `build.yaml` entry), `make build`. Workspace cached in Docker volume `zmk-workspace`.
- Evidence (Docker 29.3.1 aarch64, image `zmkfirmware/zmk-build-arm:stable`, tree `9669318`):
  - Docker stopped → "Docker is not running…", exit 2.
  - First build (image + Zephyr download): 186 s → `firmware/base-v1-local-9669318/`; the 3 `.uf2`
    are **byte-identical** to CI's build of `b16df65` (same keymap).
  - Cached rebuild: ~21 s. Uncommitted keymap edit → `unversioned-local-9669318-dirty/`, `dirty: yes`.
  - Broken keymap (`&kp NOT_A_KEY`) → exit 2, devicetree error pointing at `lily58.keymap:32`.
- Defect found and fixed: a failed build wrote into the final folder, which could keep older
  `.uf2` under a valid-looking name. Now builds go to `firmware/.build-*` and are moved into place
  only on success (temp removed on failure); re-verified: failed build leaves no output, clean
  build still byte-identical to CI.
- Limit: two different uncommitted states of the same commit share the `-dirty` folder name; the
  latest successful build wins.

## Iteration 6 (2026-11-27): guided flashing

- Feedback F-6 (user): automate the upload; manual reset is fine, CLI must guide step by step.
  New AC-26 in the spec.
- Changes: `scripts/flash.sh`, `make flash [SIDE=left|right|both] [DIR=…]`. Knobs for testing
  without hardware: `NICENANO=<path>` (mount point), `FLASH_TIMEOUT=<s>`.
- Evidence (simulated drive, `scratchpad/fake-nicenano.sh`: appears after 2 s with `INFO_UF2.TXT`,
  disappears 1 s after a `.uf2` lands):
  - `make flash`: picked newest `firmware/base-v1-local-9669318`, printed layout.txt and steps
    1–3, received `.uf2` byte-identical to the build, exit 0.
  - `SIDE=both DIR=firmware/base-v1-b16df65`: left then right, each received file identical.
  - `SIDE=middle`, `DIR=firmware/nope`, drive never appears (`FLASH_TIMEOUT=3`) → clear
    messages, make exits with error.
- Not verified: a real nice!nano (mount name, `cp -X` on the real drive, reboot timing). AC-26
  stays unverified on hardware until the user runs `make flash`; that run also closes AC-11.
- Follow-up F-7 (user): choose which build to flash. AC-26 superseded by AC-27 (build menu).
  Evidence (simulated drive): menu lists 3 builds newest first with layout/commit/local|CI/dirty/
  date; Enter → newest flashed (identical file); `3` → `base-v1-b16df65` flashed (identical);
  `9` and `x` → "Invalid choice … (pick 1-3)", error exit; `DIR=` → no menu. Also exercised:
  drive already mounted → "assuming it is the LEFT half". A first attempt piped through `head`
  broke the pipe (test harness mistake, not a script defect) and was rerun.
- Follow-up F-8 (user): `make build` should follow the same menu logic and let the user choose
  the layout. AC-25 superseded by AC-28. `scripts/build-local.sh` stages `config/` with the chosen
  keymap in `firmware/.cfg-*` (removed on exit) and mounts it read-only; container side unchanged.
  Evidence (Docker, tree `efab0fc`): menu `1) config (matches base-v1)`, `2) base-v1`, `3) WOW-v1`;
  `3` → `firmware/WOW-v1-local-efab0fc/` with `source: layouts/WOW/v001.keymap`, `.uf2` identical
  to the base-v1 build (WOW v1 = base + header comment); `LAYOUT=base-v1` → no menu; Enter →
  working tree; `LAYOUT=nope-v9` → "Unknown LAYOUT… Available: config base-v1 WOW-v1"; `x` →
  "Invalid choice"; no `.cfg-*`/`.build-*` left; `config/` untouched.
- Follow-up F-9 (user): `make clear` to clean the firmware. AC-29. Evidence, only on a fake
  `firmware/` in the scratchpad (`make -f <repo>/Makefile -C <scratch> clear`; the real folder
  was never cleared): `n` and no input → "Cancelled: nothing deleted", all 3 entries (incl.
  `.build-abc`) kept; `y` → contents removed, folder kept; rerun → "already empty"; `YES=1` →
  deletes without asking, hidden `.cfg-1` included.
- Follow-up F-10 (user): a Guide tab with all the documentation. AC-30. `web/index.html` only:
  `Editor | Guide` segmented switch, `#editor-view` wrapper, static `<article id="guide-view">`
  (flow diagram, concepts, editor, bindings, the 5 make commands with options/examples,
  workflows, troubleshooting). Facts cross-checked against the code (port 8058 / `PORT`,
  `FLASH_TIMEOUT` 120 s, `REF ?= HEAD`, `SIDE ?= left`, `ensureBase` on start). Evidence (Chrome,
  scratch copy): unsaved edit (ESC→F13) survives Editor → Guide → Editor; `#g-trouble`,
  `#guide` and a real reload on `#g-bindings` open the guide at the section; all TOC links resolve;
  dark and light screenshots. Fixed during the check: the workflow example used
  `git commit -am` (would commit unrelated changes) → explicit `git add config/lily58.keymap`;
  section links were rewritten to `#guide` on load → now kept and scrolled to.
- Follow-up F-11 (user): nicer "How it fits together" graphic. The ASCII `<pre>` became an
  HTML/CSS flow (nodes by kind: editor action, command, file; fork/merge brackets; arrows;
  legend; `role="img"` + `aria-label`). Same content; AC-30 unchanged. Evidence: dark and light
  screenshots on a scratch copy; tests 20 pass. **Unverified**: the narrow-window layout
  (≤640 px stacks the lanes); `resize_window` did not change the viewport (innerWidth stayed 1512).
