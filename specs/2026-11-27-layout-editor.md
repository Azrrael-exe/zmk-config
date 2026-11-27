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
