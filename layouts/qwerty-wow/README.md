# qwerty-wow: WoW on the Lily58 left half

Layout `qwerty-wow` v1 for Lily58 and ZMK. This is the Markdown version of [README.html](README.html),
which also has an interactive keyboard.

This layout adds three gaming layers for World of Warcraft on the left half:
- ESDF movement in every layer.
- The two extra layers held with the thumb.
- Every key sends one plain keycode, unique across the three layers.

The WoW layers are for gaming only. Chat is typed on another keyboard.

| | Decision | Why |
|---|---|---|
| **Keep** | ESDF → WASD in firmware | Frees Q, A and Z. WoW's default movement binds keep working. |
| **Layers** | Layer holds on the thumbs | The thumb next to Space holds WOW_LOWER. The next one out holds WOW_RAISE. |
| **Skip** | ZMK macros for combat | An in-game `/macro` does the same with no policy risk. |

Evidence tags:
- **[M]** measured, peer-reviewed data.
- **[D]** design rationale from layout authors, not measured.
- **[A]** anecdote or practitioner opinion.

No study tested gaming keyboards directly, so every per-key recommendation is an inference.

## How it works

The keymap is [v001.keymap](v001.keymap). It has the normal QWERTY, LOWER, RAISE and ADJUST layers plus
three WoW layers. Every left-half key is written out explicitly in each WoW layer, so the file and the
editor show what each key sends.

| Action | Keys | Binding |
|---|---|---|
| Enter WoW mode | Hold LOWER + RAISE (ADJUST), tap physical W | `&to WOW` on ADJUST |
| Combat layer | Hold the thumb key next to Space | `&mo WOW_LOWER` |
| Utility layer | Hold the next thumb key out | `&mo WOW_RAISE` |
| Back to typing | Tap RAISE on the right half | `&to QWERTY`, which turns every WoW layer off |

- **Movement.** Physical E S D F send W A S D in all three layers. Physical W sends `E` and A sends `F`,
  the two letters the remap left free.
- **Unique keycodes.** Every ability key sends a different keycode in WOW, WOW_LOWER and WOW_RAISE. The
  keycodes are numbers, letters, F-keys and punctuation. F4 is not used, so Alt+F4 cannot close the
  game. WoW sees each layer and key pair as its own bind.
- **Shared on purpose.** ESDF, Space, ESC, Tab, Shift, Ctrl and Alt send the same in every layer. You can
  move, jump, target, cancel and use modifiers from any of them.
- **The cost.** You cannot jump or press Alt while you hold a layer, because the same thumb does all
  three. The layers carry cooldowns and utility, which you rarely press mid-jump. If it matters, put
  `&kp SPACE` on a pinky key of that layer.
- **Kept simple on purpose [D].**
  - `&mo` is instant.
  - No `&lt`: it adds a 200 ms tapping term.
  - No combos: their 50 ms window misfires when you mash keys.
  - 6-key rollover is enough because layer keys send nothing. NKRO only adds BIOS risk.
  - Debounce, 1 ms USB polling and the ~3.75 ms split link are negligible.
- **Modified keycodes** like `&kp LA(N1)` are only for overflow. Prefer Alt, because Shift/Ctrl + number
  already have WoW default binds [A].
- **Build and flash.** Run `make build LAYOUT=qwerty-wow-v1`, then `make flash`. The left half is the
  central and goes on USB. The right half keeps working over BLE.

## Key map

### WOW (base layer)

![WOW base layer: role and keycode of each key](images/wow.svg)

Why it looks like this:
- The most-pressed abilities sit on the cheapest keys (see [Key cost](#key-cost)): rotation on R, V, C,
  3 and 4, and the interrupt on G.
- The defensive goes on A, the pinky's home key. It is unmodified, so it is instant in a panic.

### WOW_LOWER (hold the thumb next to Space)

![WOW_LOWER layer: combat secondary](images/wow-lower.svg)

Why it looks like this:
- This is the secondary combat layer, so it sits on the cheapest thumb key.
- Each variant sits on the key of its base ability: focus kick on G, AoE on C, burst on V. The finger
  reuses the same motion.
- Dimmed keys are the same as in WOW, so movement keeps working.

### WOW_RAISE (hold the outer thumb key)

![WOW_RAISE layer: non-combat and utility](images/wow-raise.svg)

Why it looks like this:
- It holds actions you rarely press, so it goes on the less-used thumb key.
- F-keys and punctuation keep every keycode unique. F4 is left out, so Alt+F4 cannot close the game.

### All layers in one table

Each cell gives the role and then the keycode sent.

**Tier** is the cost of pressing the key while moving: 1 is cheapest and 4 most expensive. In
WOW_LOWER and WOW_RAISE, "=" means the same key as in WOW.

| Physical | Tier | WOW | WOW_LOWER | WOW_RAISE |
|---|---|---|---|---|
| ESC | 4 | Menu · `ESC` | = | = |
| 1 | 3 | Situational · `1` | Rare utility · `0` | Rare utility · `F1` |
| 2 | 3 | Situational · `2` | Rare utility · `9` | Rare utility · `F2` |
| 3 | 2 | Rotation 4 · `3` | Long CD · `8` | Profession · `F3` |
| 4 | 2 | Rotation 5 · `4` | Long CD · `7` | UI panel · `F5` |
| 5 | 3 | Situational · `5` | Rare utility · `6` | Rare utility · `F6` |
| TAB | 4 | Target · `TAB` | = | = |
| Q | 2 | Gap closer · `Q` | @cursor variant · `P` | Flying mount · `F7` |
| W | 3 | Mid-frequency · `E` | Situational · `O` | UI toggle · `F8` |
| E | – | Forward · `W` | = | = |
| R | 1 | Rotation 1 · `R` | Major CD · `U` | Mount · `F9` |
| T | 2 | Short CD · `T` | Stun / CC · `Y` | Toy · `F10` |
| SHIFT | 4 | Shift · `LSHFT` | = | = |
| A | 2 | **Defensive** · `F` | Defensive variant · `J` | Out-of-combat buff · `L` |
| S | – | Strafe left · `A` | = | = |
| D | – | Back · `S` | = | = |
| F | – | Strafe right · `D` | = | = |
| G | 1 | **Interrupt** · `G` | Focus kick · `H` | Hearthstone · `F11` |
| CTRL | 4 | Ctrl · `LCTRL` | = | = |
| Z | 3 | Trinket · `Z` | Situational CC · `K` | `/pull` · `;` |
| X | 3 | Long CD · `X` | Situational CC · `.` | `/readycheck` · `F12` |
| C | 2 | Rotation 3 · `C` | AoE variant · `,` | Markers · `-` |
| V | 1 | Rotation 2 · `V` | Burst CD 2 · `M` | Food / drink · `=` |
| B | 2 | Utility · `B` | CC variant · `N` | Toy · `\` |
| [ | 4 | Rare · `[` | Free · `]` | Free · `` ` `` |
| ALT (thumb) | 4 | Alt · `LALT` | = | = |
| GUI (thumb) | – | hold WOW_RAISE | = | held |
| LWR (thumb) | 1 | hold WOW_LOWER | held | = |
| SPACE (thumb) | – | Jump · `SPACE` | = | = |

The roles are a starting point. Bind the actual spells in game.
- **Tanks:** treat active mitigation as rotational.
- **Healers:** one `/cast [@mouseover,help][] Spell` macro per spell does more than any firmware trick.

## Fingers: while you move, only the pinky and thumb are free

![Which finger presses each key with ESDF, and which are busy with movement](images/fingers.svg)

This is the main reason for the layout. With ESDF, the ring, middle and index fingers hold movement. A
key under any of them interrupts strafing. Only the pinky and the thumb are free. The pinky is the
weakest finger, so it should not hold layers. The layer holds go on the thumb instead.

| Digit | Job in ESDF | What the evidence says |
|---|---|---|
| Index | F (strafe right) | Most independent finger: it moves on its own over ~61% of its flexion range. It was the fastest and least fatigable in a 30 s tapping test (n=370) [M] |
| Middle | E / D (forward, back) | Loses 23±29° of range when its neighbours are held still, so C and 3 are harder to reach while strafing [M] |
| Ring | S (strafe left) | Most "enslaved" finger: it moves 40–64% as far as its neighbour. Lifting it to W or X is the worst move in the hand [M] |
| Pinky | Free: Q, A, Z, Shift, Ctrl, Tab | Slowest finger, and the one that slows most under repetition [M]. Pinky strain from held modifiers is described by clinicians and vendors, not trials [A] |
| Thumb | Space (jump), Alt, layer holds | Outside the four-finger enslaving system. Layout authors put layer access on the thumbs [D]. Thumb data comes from phones only: a neutral posture performs best [M] |

Survey numbers on gaming wrist pain disagree widely: 36% in US collegiate players, 6.25% in Danish
players. The size of the RSI risk is therefore not known.

## Key cost

![Cost of each key while moving, by tier](images/cost.svg)

- **Theory [D]:** home keys cost least. A one-row reach along the finger's own column is cheap. Sideways
  reaches cost more, and diagonal reaches to the centre columns cost most.
- **Players [A]:** they rank the number row higher than layout theory does.
- **This board:** the middle finger rests on E, so 3 and 4 are mid-tier while 1, 2 and 5 stay expensive.

The tiers in the key map are design rationale anchored on finger data, not a measured map.

## Allocation rules

- **Best keys go to the most-pressed abilities**, not the strongest ones [A]. Rotation is on R, V, C, 3
  and 4. The interrupt is on G, as ESDF players advise.
- **Defensives stay on the base layer**, unmodified, so they are instant in a panic. A held layer costs
  the same as a held modifier, so the same rule keeps defensives off both layers [A].
- **Same physical key, same family.** Put a variant on the key of its base ability, for example the
  focus interrupt on G in WOW_LOWER. This follows the Kick on F / focus Kick on Shift+F pattern [A].
- **WOW_LOWER is the secondary combat layer**, on the thumb next to Space. **WOW_RAISE is the
  non-combat layer**, one key further out. Razer's own Hypershift example shrinks an 18-key base layer
  to 5 keys on the held layer [A].
- **About 16–35 combat binds** is what most players report. This layout gives ~17 on the base layer plus
  ~15 per layer [A].

## Setup and tests in WoW

1. Bind **Strafe Left = A** and **Strafe Right = D** (physical S and F). "Never turn with the keyboard"
   is Skill Capped's one non-negotiable rule, so turn with the mouse.
2. Unbind Q and E from their default strafe actions. Physical Q and W send them, so they become ability
   keys.
3. Bind each layer key in the action bar addon or the Keybindings menu. With Bartender4, type `/kb` and
   hover over a button.
4. Use in-game macros for targeting: `@mouseover`, `@focus`, `@cursor`, `[mod:alt]`.
5. Test these before you rely on them:
   - whether a modified keycode pressed while moving interrupts movement;
   - whether F13–F24 bind at all on retail;
   - Shift + numpad, which collides with NumLock.

## Macros and policy

Blizzard never wrote a "one key, one action" rule. What its official texts say:
- The EULA bans bots ("automated control of a Game") and cheats.
- The 2021 policy bans input broadcasting to several clients.
- Support declines to rule on keybinds and macros.

The one-press-one-action rule comes from players on the official forums, with no staff replies. No ban
for a firmware macro alone was found [A].

| Status | ZMK construct | Reading |
|---|---|---|
| Safe | `&kp` one keycode, `&kp LA(N1)`, `&mo`, `&to`, the ESDF→WASD remap | One press, one input; indistinguishable from a normal keyboard |
| Preferred | In-game `/macro` with `@mouseover`, `@focus`, `[mod:]` | The client runs it under its own one-ability-per-press rules |
| Grey | A ZMK macro that types a chat or slash command; `&kt W` autorun | Many key events, no combat effect. Use the in-game macro or the autorun bind instead |
| Risky | A firmware macro that taps two or more abilities; delays to beat the GCD; turbo | Matches the community definition of automation |
| Banned | Input broadcasting to several clients | Explicit 2021 policy |

ZMK macros tap with 15 ms waits and 30 ms taps by default, so a 20-character chat line takes about a
second. That is fine for UI and useless for combat. **Recommendation: define no ZMK macros for WoW.**

## What the evidence does not cover

- No study measures pressing accuracy while other fingers hold movement keys, or thumb fatigue on a
  physical keyboard.
- The cost tiers are design rationale anchored on finger data, not a measured map. The carpalx effort
  model could not be retrieved.
- No WoW layout for a Lily58 or Corne was found, and Reddit could not be searched.
- Which thumb key sits under your relaxed thumb depends on your hand and the case. Check it before you
  flash. If W or X breaks your strafing in play, that outweighs the table.

## Sources

### Measured [M]
- van den Noort et al. 2016, variable and asymmetric range of enslaving. https://pmc.ncbi.nlm.nih.gov/articles/PMC5167409/
- Zatsiorsky / Latash group, finger enslaving. https://pmc.ncbi.nlm.nih.gov/articles/PMC2481561
- Heimhofer et al. 2024, finger tapping speed and fatigability (n=370). https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2024.1427336/full
- Pianists vs non-musicians, finger speed. https://pubmed.ncbi.nlm.nih.gov/15784948/
- Radwin et al. 1992, finger force sharing. https://ergo.wisc.edu/wp-content/uploads/sites/901/2020/04/Radwin-et-al-1992.pdf
- DiFrancisco-Donoghue et al. 2019, collegiate esports injuries. https://bmjopensem.bmj.com/content/5/1/e000467
- Lindberg et al. 2020, Danish esports athletes. https://bmjopensem.bmj.com/content/6/1/000799
- Thumb posture and motor performance on mobile devices. https://pubmed.ncbi.nlm.nih.gov/22858316/
- Trudeau et al. 2013, split tablet keyboards. https://dx.doi.org/10.1371%2Fjournal.pone.0067525
- Cornell ergonomics, split keyboards. https://ergo.human.cornell.edu/AHTutorials/aben10299/tsld071.htm

### Design rationale and documentation [D]
- Workman layout principles. https://workmanlayout.org/
- Miryoku reference docs. https://github.com/manna-harbour/miryoku/tree/master/docs/reference
- ZMK docs:
  - [Macros](https://zmk.dev/docs/keymaps/behaviors/macros)
  - [Behavior config](https://zmk.dev/docs/config/behaviors)
  - [Hold-Tap](https://zmk.dev/docs/keymaps/behaviors/hold-tap)
  - [Combos](https://zmk.dev/docs/keymaps/combos)
  - [Layers](https://zmk.dev/docs/keymaps/behaviors/layers)
  - [System config](https://zmk.dev/docs/config/system)
  - [Split](https://zmk.dev/docs/features/split-keyboards)
  - [Debouncing](https://zmk.dev/docs/features/debouncing)
  - [Key Toggle](https://zmk.dev/docs/keymaps/behaviors/key-toggle)
- Warcraft Wiki, macro conditionals. https://warcraft.wiki.gg/wiki/Macro_conditionals
- Razer Tartarus V2 Pro. https://www.razer.com/gaming-keypads/razer-tartarus-v2-pro

### Official Blizzard
- Blizzard EULA (rev. 21 March 2024). https://www.blizzard.com/en-us/legal/fba4d00f-c7e4-4883-b8b9-1b4500a402ea/blizzard-end-user-license-agreement
- Policy update for input broadcasting software (2021). https://news.blizzard.com/en-us/article/23558957/policy-update-for-input-broadcasting-software
- Combat philosophy and addon disarmament in Midnight. https://news.blizzard.com/en-us/article/24246290/combat-philosophy-and-addon-disarmament-in-midnight
- Blizzard Support, AddOns, macros and keybinds. https://us.support.blizzard.com/en/article/47368

### Practitioner guides and anecdote [A]
- Skill Capped, WoW keybindings guide (Midnight). https://www.skill-capped.com/wowarticles/general/keybindings-guide/
- Engadget 2011, ESDF and the roaming index finger. https://www.engadget.com/2011/03/08/blood-sport-pvp-keybindings-esdf-and-roaming-index-finger-v/
- Method, Havoc DH interface and macros (12.1.5). https://www.method.gg/guides/havoc-demon-hunter/interface-and-macros
- Blizzard forums:
  - [ESDF vs WASD](https://us.forums.blizzard.com/en/wow/t/anyone-else-use-esdf-instead-of-wasd/1970188)
  - [How do you use your keybinds](https://us.forums.blizzard.com/en/wow/t/how-do-you-use-your-keybinds/403257)
  - [Keybind tier list](https://us.forums.blizzard.com/en/wow/t/the-definitive-keybind-tier-list/471328)
  - [Tartarus keybindings](https://us.forums.blizzard.com/en/wow/t/razer-tartatus-pro-keybindings/450504)
  - [Hardware macros and RSI](https://us.forums.blizzard.com/en/wow/t/i-am-looking-for-an-official-interpretation-of-the-tos-on-the-usage-of-hardware-macros-to-avoid-rsi/1415005)
  - [Programmable keyboard](https://us.forums.blizzard.com/en/wow/t/using-a-programmable-keyboard-to-overcome-wrist-issues/1298193)
  - [F13–F24](https://us.forums.blizzard.com/en/wow/t/suggestion-f13-f24-keys/207411)
  - [Shift+NumPad5](https://us.forums.blizzard.com/en/wow/t/shift-numpad5-is-null/762523)
  - [Possible ban situation](https://us.forums.blizzard.com/en/wow/t/fyi-possible-ban-situation/2188198)
- MMO-Champion, how many binds do you use. https://www.mmo-champion.com/threads/1951617-How-many-binds-do-you-use/page5
- Dygma, thumb keys vs home-row mods. https://dygma.com/blogs/ergonomics/home-row-modifiers-vs-thumbkeys
- Attack Shark, pinky fatigue in MMOs (vendor). https://attackshark.com/blogs/knowledges/ergonomic-shift-mapping-mmo-pinky-fatigue
- 1-hp.org, pinky-side wrist pain from gaming (clinical, not peer-reviewed). https://1-hp.org/pinky-side-wrist-pain-from-gaming/
