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
- Run tests: `node --test web/*.test.js` (Node 25 does not accept a directory argument).

## Checkpoint (2026-11-27)

| Stage | Status | ACs | Evidence |
|---|---|---|---|
| 1 Core | completed, awaiting review | 5, 6, 7, 9, 10 (logic level) | `node --test web/*.test.js`: 8 pass, 0 fail (Node v25.9.0, uncommitted tree on `900c2dd`) |
| 2 Server | pending | 1, 8 | — |
| 3 UI | pending | 1, 2, 3, 4, 8, 12 | — |
| 4 End to end | pending | 11 | — |

- AC-5/6/7/9/10 pass at logic level only; they are fully passed once the UI drives them (stage 3).
- No project check command exists (`.harness/check.sh`, `.claude/check.sh`, `just`, `make`).
- Code reference: base `900c2dd`; uncommitted: README.md, .gitignore (user's, pre-existing),
  spec, this file, `web/keymap.js`, `web/keymap.test.js`.
- Next action: user reviews stage 1 and decides on committing; then plan stage 2 (server).
