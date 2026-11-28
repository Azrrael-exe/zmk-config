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
