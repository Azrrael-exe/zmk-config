# Graphical layout editor for the Lily58 keymap

Status: approved 2026-11-27 (user, in session). Revisions are listed at the end.

## Goal
Experiment visually with key layouts for the Lily58 and turn the chosen one into
`config/lily58.keymap`, ready for the existing CI build and flashing.

## Context
Today layouts are edited by hand in `config/lily58.keymap` (4 layers × 58 bindings,
`#define` per layer, a `conditional_layers` tri-layer). Mistakes show up only as CI
failures. CI (`.github/workflows/build.yml`) already compiles whatever is pushed;
flashing is documented in README.md. OLED/display work is a later iteration.

## In scope
- Local web app: `node web/server.js` serves `web/index.html` on 127.0.0.1.
- Draw the 58 keys in the Lily58 physical arrangement (README "Key positions").
- View any layer; edit a key's binding (common-keycode picker + free-text ZMK binding);
  swap two keys by drag and drop.
- Layer management: add, rename, delete layers.
- Named variants stored as full keymap files in `layouts/<name>.keymap`: save, list, open.
- "Apply": write the current draft to `config/lily58.keymap`. User reviews, commits and
  pushes; CI compiles.

## Out of scope
- OLED/display, `lily58.conf`, `build.yaml`, `west.yml`.
- Combos, behavior definitions (hold-tap tuning, macros), reordering layers.
- Commit/push/CI trigger/flash from the app; ZMK Studio integration.
- Validating keycodes against ZMK (CI remains the authority).
- Hosting, other keyboards, undo/redo.

## Acceptance criteria
- **AC-1**: Given the repo, when I run `node web/server.js` and open the printed URL,
  then I see 58 keys laid out as in README "Key positions", labelled with the bindings
  of the first layer of `config/lily58.keymap`.
- **AC-2**: Given the app is open, when I pick a layer tab, then the keys show that layer's
  bindings, with `&trans` shown as `▽` and `&none` as `✗`.
- **AC-3**: When I click a key and choose a keycode from the picker or type a binding
  (e.g. `&mt LSHFT A`), then that key in the current layer shows the new binding.
  A binding not starting with `&` is rejected with a message.
- **AC-4**: When I drag key A onto key B, then their bindings swap in the current layer only.
- **AC-5**: When I add a layer named `NAV`, then a new last layer appears with 58 `&trans`
  bindings, and the saved keymap contains `#define NAV <next index>` and a layer node with
  `display-name = "NAV"`.
- **AC-6**: When I rename layer `LOWER` to `SYM`, then the saved keymap uses `SYM` in its
  `#define`, `display-name`, and every reference (`&mo`, `&lt`, `&tog`, `&to`, `&sl`,
  `conditional_layers`); no `LOWER` identifier remains.
- **AC-7**: When I delete a layer referenced elsewhere, then deletion is refused and the
  referencing positions/nodes are listed. When I delete an unreferenced layer, it is removed
  and the remaining `#define`s are renumbered 0..n-1 in order.
- **AC-8**: When I save the draft as variant `gaming`, then `layouts/gaming.keymap` exists;
  the variant list shows it; opening it loads its layers. Names outside `[A-Za-z0-9_-]+`
  are rejected by the server.
- **AC-9**: When I press Apply, then `config/lily58.keymap` holds the draft; everything
  outside the layer `#define`s and the `keymap { }` node is byte-identical to before.
- **AC-10**: Given the unmodified `config/lily58.keymap`, when I open it and Apply without
  changes, then every layer's name and bindings parse back identical (formatting may change).
- **AC-11**: Given a keymap applied by the app and pushed, when CI runs, then the build
  succeeds and the flashed left half types the edited key.
- **AC-12**: Given unsaved edits, when I close or reload the tab, then the browser asks
  for confirmation.

## Constraints
- No new dependencies: Node stdlib server (no npm, no package.json), single HTML file with vanilla JS, no build step.
- Server listens on 127.0.0.1 only; writes only `config/lily58.keymap` and `layouts/*.keymap`.
- Parsing, serialising and layer operations live in `web/keymap.js`, shared by browser and Node, tested with `node --test`.
- Comments inside the `keymap { }` node are not preserved (none exist today).

## Open questions
- None blocking.

## Verification
| AC | How |
|---|---|
| AC-5, 6, 7, 8 (name rule), 9, 10 | Unit tests (parser/serialiser/layer ops/name validation) |
| AC-1, 2, 3, 4, 8, 12 | Manual check in the browser |
| AC-11 | Push a branch + CI run + flash; push needs user approval, flashing is manual |

## Revisions
- 2026-11-27: initial approved version.
- 2026-11-27: DEC-1 (approved with the stage 1 plan): Python server/core replaced by Node
  stdlib + one JS module shared with the browser. Changed: In scope (run command), AC-1
  (run command), Constraints. AC meaning unchanged.
- 2026-11-27: Iteration 2 approved by the user in session (layouts as workspaces with
  versions). AC-8 and AC-9 superseded; AC-13..AC-19 added. See below.

## Iteration 2 (2026-11-27): layouts as workspaces with versions

User feedback after stage 3 delivery: "work on each layout as a separate tab, choose the layout
from a dropdown, each layout must have its own versioning". Classified as a new requirement.

### Requirement history
- ~~AC-8~~ superseded by AC-13, AC-16, AC-17, AC-18 (single-file variants → versioned layouts).
- ~~AC-9~~ superseded by AC-19 (Apply writes a saved version, not an arbitrary draft).
- AC-1..7, AC-10, AC-11, AC-12 unchanged. AC-3..7 apply to layout drafts (the Keyboard view is
  read-only, AC-15).

### New acceptance criteria
- **AC-13**: The layout dropdown lists "Keyboard" plus every layout in `layouts/`. Selecting a
  layout for the first time loads its latest version.
- **AC-14**: Given unsaved edits in layout A, when I switch to B, edit it, and switch back to A,
  then A still has its edits; A and B are marked unsaved (•) in the dropdown. Nothing is written
  to disk.
- **AC-15**: The Keyboard entry shows `config/lily58.keymap` read-only (editing and layer controls
  disabled) and states "applied: <layout> vN" when the file is byte-identical to a saved version,
  otherwise "not from a saved version".
- **AC-16**: When I create layout `gaming` (name `[A-Za-z0-9_-]+`, not already used), then
  `layouts/gaming/v001.keymap` is created from what is on screen (Keyboard or the current draft)
  and becomes the selected layout.
- **AC-17**: When I save layout L (latest vN) with an optional note, then `v(N+1)` is created
  with a first line `// layout: L vN+1 (date): note`; earlier versions stay byte-identical; the
  server never overwrites an existing version file.
- **AC-18**: The history of the current layout lists every version with number, date and note.
  Opening an older version loads it as the draft; saving from it creates a new latest version.
- **AC-19**: When I press Apply on layout L, then unsaved edits are first saved as a new version
  and that version file is copied byte for byte to `config/lily58.keymap`; Keyboard then shows
  "applied: L vN". Apply is unavailable on the Keyboard entry.

### Out of scope (iteration 2)
Deleting/renaming layouts or versions, visual diff between versions, drafts surviving a page
reload, git commits from the app.

### Verification (iteration 2)
| AC | How |
|---|---|
| AC-15 (applied detection), 16 (name rule), 17, 19 (server side) | `node --test web/*.test.js` |
| AC-13, 14, 15, 16, 18, 19 (UI) | Manual check in the browser against a scratch copy of the repo |

## Iteration 3 (2026-11-27): protected base layout, split halves

Feedback while testing iteration 2 locally (user, in session), approved with the stage 7 plan:
- F-2 "separate the two halves graphically" → new requirement.
- F-3 "a base layout equal to the current config keymap, not modifiable, always a base to go
  back to" → changed requirement: the live read-only Keyboard view becomes a frozen `base`.

### Requirement history
- ~~AC-13~~ superseded by AC-20; ~~AC-15~~ superseded by AC-21 + AC-22. Others unchanged
  ("what is on screen" in AC-16 is now `base` or a draft).

### New acceptance criteria
- **AC-20**: The dropdown lists `base` first, then every other layout; on page load `base` is selected.
- **AC-21**: When the server starts and `layouts/base/` has no version, `layouts/base/v001.keymap`
  is created as a byte-for-byte copy of `config/lily58.keymap`. `base` is read-only: edit,
  layer and Save controls are disabled, and the server refuses new versions of `base` (403).
  An existing base is never rewritten, even if `config/` changes later.
- **AC-22**: A status line always shows `config/lily58.keymap: applied <layout> vN` or
  `not from a saved version`. Applying `base` restores `config/lily58.keymap` to it byte for byte.
- **AC-23**: The board shows a visible gap between the left half (keys 0–5, 12–17, 24–29,
  36–42, 50–53) and the right half.

### Out of scope (iteration 3)
Re-snapshotting `base` from the app (delete `layouts/base/` and restart the server to do it).

## Iteration 4 (2026-11-27): know which layout a firmware was built from

Feedback (user, in session): "I want to know which layout a compiled version corresponds to";
chosen: at download time, local, no CI change. New requirement; approved with its plan.

- **AC-24**: Given a commit (default `HEAD`, or `REF=<commit>`) with a successful CI run, when I
  run `make firmware`, then the run's `firmware` artifact is downloaded to
  `firmware/<layout>-v<N>-<sha7>/` (e.g. `firmware/base-v1-b16df65/`) with a `layout.txt` naming
  layout, version, commit and run URL. The layout is the saved version byte-identical to
  `config/lily58.keymap` at that commit; if none matches, the folder is `unversioned-<sha7>`.
  Without a successful run for that commit it fails with a clear message and downloads nothing.
- Out of scope: renaming CI artifacts, showing builds in the editor, identifying the layout from
  the keyboard itself.

## Iteration 5 (2026-11-27): local builds with Docker

Feedback (user, in session): "build locally without GitHub"; chosen: Docker. New requirement;
approved with its plan.

- **AC-25**: Given Docker is running, when I run `make build`, then every target of `build.yaml`
  is compiled from the working tree with the CI image (`zmkfirmware/zmk-build-arm:stable`), and
  the `.uf2` files (same names as CI's) land in `firmware/<layout>-v<N>-local-<sha7>[-dirty]/`
  with a `layout.txt` (layout, commit, local docker build, dirty yes/no). `-dirty` when `config/`
  or `build.yaml` differ from `HEAD`. A failing target stops the build with the west error and a
  non-zero exit. If Docker is not running it says so and exits without building.
- Out of scope: installing/starting Docker for the user, flashing, replacing CI.
