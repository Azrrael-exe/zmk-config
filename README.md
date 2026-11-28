# Lily58 ZMK config

ZMK firmware config for a wireless Lily58 split keyboard driven by two Nice!Nano (nRF52840) controllers.
The keymap is a port of a previous QMK keymap. GitHub Actions builds the firmware; nothing needs to be installed locally.

## Repo layout

| Path | Purpose |
|---|---|
| `config/lily58.keymap` | Layers and key bindings. Most changes happen here. |
| `config/lily58.conf` | Kconfig options (display, ZMK Studio, sleep, ...). |
| `config/west.yml` | Pins the ZMK version (`v0.3`). |
| `build.yaml` | Build matrix: which board/shield combinations CI compiles. |
| `.github/workflows/build.yml` | Calls ZMK's reusable `build-user-config` workflow on push, PR or manual run. |
| `firmware/` | Local download of built `.uf2` files. Git-ignored. |

The **left half is the central**: it talks to the computer over USB/Bluetooth, and the right half talks only to the left.
ZMK Studio over USB is enabled on the left half only.

## Build

1. Push to any branch, or run the workflow manually from the **Actions** tab (`workflow_dispatch`).
2. Open the finished run and download the `firmware` artifact. With the GitHub CLI:

   ```sh
   gh run download --name firmware --dir firmware
   ```

The artifact contains:

| File | Flash to |
|---|---|
| `lily58_left-nice_nano_v2-zmk.uf2` | Left half |
| `lily58_right-nice_nano_v2-zmk.uf2` | Right half |
| `settings_reset-nice_nano_v2-zmk.uf2` | Either half, only to wipe stored settings (see Troubleshooting) |

## Flash

`make flash` guides you through both halves (`make flash SIDE=left` for one). By hand, for each half:

1. Disconnect its battery (unplug it or switch it off). Flashing with the battery connected can fail.
2. Connect it over USB.
3. Double-tap the reset button. A drive named `NICENANO` mounts.
4. Copy the matching `.uf2` onto the drive. The controller reboots by itself.
   On macOS a "disk not ejected properly" warning is expected and harmless.

After a keymap change, only the left half needs reflashing (`make flash SIDE=left`). Reflash both halves when you change ZMK version, `.conf` options or `build.yaml`.

## Daily use

### Layers

`.` = transparent (falls through to the layer below), `✗` = does nothing.

**QWERTY** (base)

```
ESC   1    2    3    4    5                    6    7    8    9    0    `
TAB   Q    W    E    R    T                    Y    U    I    O    P    -
SHIFT A    S    D    F    G                    H    J    K    L    ;    '
CTRL  Z    X    C    V    B    [          ]    N    M    ,    .    /    SHIFT
               ALT  GUI  LOWER SPACE   ENTER RAISE BSPC GUI
```

**LOWER** (hold left inner thumb)

```
.     .    .    .    .    .                    .    .    .    .    .    .
F1    F2   F3   F4   F5   F6                   F7   F8   F9   F10  F11  F12
`     !    @    #    $    %                    ^    &    *    (    )    ~
.     .    .    .    .    .    .          .    ✗    _    +    {    }    |
```

**RAISE** (hold right inner thumb)

```
.     .    .    .    .    .                    .    .    .    .    .    .
`     1    2    3    4    5                    6    7    8    9    0    .
F1    F2   F3   F4   F5   F6                   ✗    ←    ↓    ↑    →    ✗
CTRL  F8   F9   F10  F11  F12  .          .    +    -    =    [    ]    \
```

**ADJUST** (hold LOWER + RAISE together)

```
BTCLR BT0  BT1  BT2  BT3  BT4                  ✗    ✗    ✗    ✗    ✗    UNLOCK
OUT   ✗    ✗    ✗    ✗    ✗                    ✗    ✗    ✗    ✗    ✗    ✗
```

Thumb keys are transparent on every layer except QWERTY.

### Bluetooth

- `BT0`–`BT4`: switch between 5 pairing profiles (one per host).
- `BTCLR`: forget the pairing of the **current** profile, so you can pair it again.
- `OUT`: toggle the output between USB and Bluetooth when the left half is plugged in.

To pair a new computer: select a free profile (or clear the current one), then pick the keyboard in the computer's Bluetooth settings.

### ZMK Studio

[ZMK Studio](https://zmk.studio) remaps keys live without rebuilding:

1. Connect the left half over USB and open zmk.studio in Chrome/Edge (or the desktop app).
2. Press `UNLOCK` (ADJUST layer, top-right key) when Studio asks.

Studio changes are saved on the keyboard and **override `lily58.keymap`**, even after you reflash.
Use *Restore Stock Settings* in Studio to return to the file's keymap. Put changes you want to keep in the keymap file.

## Extending

All keymap syntax is documented at <https://zmk.dev/docs/keymaps>. Keycode names: <https://zmk.dev/docs/keymaps/list-of-keycodes>.

### Change a key

Edit the binding in the layer inside `config/lily58.keymap`, e.g. `&kp GRAVE` → `&kp EQUAL`. Push, download, flash the left half.
Each layer's `bindings` must keep exactly 58 entries. Fill unused keys with `&trans` or `&none`.

### Key positions

Combos and some behaviors refer to keys by position number:

```
 0  1  2  3  4  5                 6  7  8  9 10 11
12 13 14 15 16 17                18 19 20 21 22 23
24 25 26 27 28 29                30 31 32 33 34 35
36 37 38 39 40 41 42          43 44 45 46 47 48 49
            50 51 52 53    54 55 56 57
```

### Add a layer

1. Add a `#define` with the next index (`#define NAV 4`).
2. Add a node inside `keymap { ... }`. Copy an existing layer and keep 58 bindings:

   ```dts
   nav_layer {
       display-name = "NAV";
       bindings = < ... >;
   };
   ```

3. Bind a key to reach it: `&mo NAV` (hold), `&tog NAV` (toggle) or `&lt NAV SPACE` (hold for layer, tap for space).

Layer order matters: a higher index wins over a lower one when both are active.
`ADJUST` is activated automatically by the `conditional_layers` block when `LOWER` and `RAISE` are both held.

### Add a combo

Press several keys at once to send another key. Add this inside the root `/ { ... }` node:

```dts
combos {
    compatible = "zmk,combos";
    combo_esc {
        timeout-ms = <50>;
        key-positions = <13 14>;   // Q + W
        bindings = <&kp ESC>;
    };
};
```

### Home-row mods, macros and other behaviors

See <https://zmk.dev/docs/keymaps/behaviors>. Most behaviors are a new node in the keymap plus a binding that uses it.

### Kconfig options

Add `CONFIG_...=y` lines to `config/lily58.conf` and reflash **both** halves. Useful ones:

| Option | Effect |
|---|---|
| `CONFIG_ZMK_DISPLAY=y` | OLED support. Already on. Set it to `n` if you have no OLEDs; it costs battery. |
| `CONFIG_ZMK_SLEEP=y` + `CONFIG_ZMK_IDLE_SLEEP_TIMEOUT=900000` | Deep sleep after 15 min idle. Wake with any key. |
| `CONFIG_ZMK_SPLIT_BLE_CENTRAL_BATTERY_LEVEL_FETCHING=y` + `CONFIG_ZMK_SPLIT_BLE_CENTRAL_BATTERY_LEVEL_PROXY=y` | Reports the right half's battery level to the computer too. Many OSes only show the first battery without extra tools. |

Full list: <https://zmk.dev/docs/config>.

### Upgrade ZMK

Change `revision` in `config/west.yml` **and** the `@v0.3` tag in `.github/workflows/build.yml` to the same release.
Read the ZMK release notes first: renamed behaviors or options break the build. Then reflash both halves.

### Build targets

`build.yaml` lists what CI compiles. Each entry is a `board` + `shield`, with an optional `snippet`.
`settings_reset` is there for troubleshooting only. Different controller → change `board` (e.g. `nice_nano_v2` stays correct for pin-compatible Nice!Nano clones).

## Troubleshooting

| Symptom | Fix |
|---|---|
| Halves don't talk to each other (right half dead) | Flash `settings_reset` on **both** halves, then flash left and right firmware again. Reset both halves together so they re-pair. Then clear and re-pair your computers' Bluetooth profiles. |
| Computer won't reconnect | Remove the keyboard from the computer's Bluetooth list, press `BTCLR` on that profile, pair again. |
| CI build fails | Open the failed run; the log names the line in the keymap. Usually a typo in a keycode or a layer without 58 bindings. |
| Keymap file changes have no effect | Studio changes are overriding them: *Restore Stock Settings* in Studio. |
