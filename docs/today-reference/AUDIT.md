# Today 1:1 audit

Reference: `docs/today-reference/screens/01..06` (true 299:647 renders, 1032 x 2235) and `reference/*`. Measured with
`node scripts/today-audit.mjs before|after` (`e2e/today-audit.spec.ts`, not part of `pnpm verify`) on the web export at
**393 and 360 wide**, driving the real UI (taps on goals and weather) into each reference state. Captures:
`artifacts/today-audit/<phase>/NN@W.png` (gitignored); the ones that matter are copied to `evidence/`.

## What is measured

Position and size of every block (path card, message bar, five path nodes, heart strip, goals header, three cards, menu icon,
sheep box), background colors, radii, the 2 u hard-shadow plate of each card, text content, font family (Rubik weight), font
size, text color, strike-through, and the .7 opacity of done cards. A delta is any difference of more than 1 u in position,
size or radius, 0.2 u in font size, 2/255 in a color channel, or any text/font/opacity/decoration mismatch.

## Before and after

| | before | after |
| --- | --- | --- |
| deltas, 6 states x 2 widths | 11 per state (132) | **0** |

The 11 "before" deltas were all defects in the **audit harness itself**, not in the screen: three-digit hex colors were parsed
wrongly (5 deltas: every white text color) and the card-face probe measured the wrapper instead of the face (6 deltas: card
bg and radius, 3 cards x 2 props). The screen's own numbers did not change between the two runs; every position, size, font,
color, radius, text, shadow plate and opacity was within tolerance from the first run. Pixel bands below are therefore
identical before and after.

Mean absolute RGB difference per band against the reference (0 = identical; text antialiasing and the static web sheep keep
it above 0). Web, 393 wide, both phases:

| state | scene + sheep (0-236) | path card (236-340) | heart + header (340-406) | goals (406-566) |
| --- | --- | --- | --- | --- |
| 01 | 10.67 | 5.82 | 6.61 | 6.59 |
| 02 | 10.70 | 5.24 | 6.92 | 6.59 |
| 03 | 10.35 | 5.12 | 8.81 | 6.08 |
| 04 | 10.40 | 5.05 | 6.68 | 5.54 |
| 05 | 10.55 | 6.22 | 7.53 | 5.04 |
| 06 | 10.66 | 5.64 | 5.70 | 5.04 |

360 wide is within 0.2 of these (see `artifacts/today-audit/after/*.json`, `diff`).

## Remaining differences, explained

- **Scene + sheep band (about 10.6 on web)**: the web export draws the static sheep (`LambStatic`; Rive is native only) and it is
  larger and drawn differently from the Rive sheep in the reference. See `evidence/web-01-ref-mine-diff.png` (reference | mine | diff).
  On the iOS simulator, with the Rive sheep, the same band is 6.5 to 7.3 (table below); the rest is the sky gradient banding.
- **Text edges** (every other band, 4 to 9): the diff image shows doubled glyph edges, a sub-pixel offset between Chrome's text
  rasterizer and the reference render. Measured positions are within 1 u.
- **Goal 1 title**: the app shows today's real study reading ("Read John 3" in the fake backend, "Read Matthew 6" on the
  device), the reference shows the sample "Read Psalm 23". This is the data decision in SPEC.md, not a delta.
- **Tab bar**: the app's shared 4-tab bar (Pasture, Quests, Today, Study, raised Today) is used with Today's colors
  (`#8FB873F2`, labels `#3E6530`), as SPEC.md says ("shared component; only colors change"). The reference draws a 6-tab bar. **Superseded (#308):** the shared bar now has exactly 5 tabs (Pasture, Quests, Today, Circle, Study; Bible and Me are not tabs), with the handoff's SVG icons, flat Today and per-screen tints for all five.
  The bar sits below the screen instead of over the scene, so its translucent green is composited over the app background,
  not over the meadow (at most 7/255 per channel lighter).

## iOS simulator (iPhone 17 Pro Max, 440 pt wide, Rive sheep), same bands

| capture vs reference | scene + sheep | path card | heart + header | goals |
| --- | --- | --- | --- | --- |
| sim-01 vs 01 | 6.88 | 5.56 | 6.24 | 5.53 |
| sim-03 vs 03 | 6.77 | 4.78 | 8.25 | 5.08 |
| sim-04 vs 04 | 13.99 (sheep mid-jump) | 4.80 | 8.02 | 4.68 |
| sim-05 vs 05 | 6.49 | 5.59 | 7.20 | 4.24 |
| sim-06 vs 06 | 7.30 | 4.56 | 5.18 | 4.24 |

Captures in `evidence/sim-*.png`. The simulator caught three things the web export cannot:

1. First words of the path card title and period label were **clipped** when Rubik finished loading after the first layout
   (native text is measured once). Fixed: Today shows the existing skeleton until the font is ready.
2. At 130% text the third goal title ended in an ellipsis ("Show love to som..."). Fixed: titles, tags, the goals-left line, the
   heart label and the card title shrink back to fit one line (`evidence/sim-130pct-goals.png`). The longest message ("You reached
   the evening. A star is waiting for you.") fits on one line at 130% (`evidence/sim-130pct-longest-message.png`).
3. The day did not survive a relaunch on a device: `expo-secure-store` rejects keys containing ":" and the store swallowed the
   error (the Quests store had the same bug). Fixed in the shared storage helper, with a regression test
   (`today-store.test.ts`). After the fix: `evidence/sim-relaunch-persisted.png`.

## Messages on one line (web, text natural width vs room in the bar minus its 14 u padding)

Longest message "You reached the evening. A star is waiting for you.": 272.1 px of 314.2 at 393 wide, 249.3 of 287.3 at 360 (87%).
All nine path and weather messages fit at both widths (`evidence/messages@393.json`, `@360.json`). At 130% text (native) the
messages shrink back to the nominal size instead of wrapping.

## Sheep moods on the simulator

`evidence/sim-moods-montage.png`: idle, happy, excited, celebrate, jump, thinking, encouraging, set through the same
`useSheepMood.play` the screen uses. Mean absolute difference of the sheep box against the first idle frame: happy 5.0, excited 6.3,
celebrate 2.6, jump 13.4, thinking 9.5, encouraging 3.9; frames of the same mood 0.9 s apart differ by 2.7 to 4.9 (idle loop;
jump 12.4). The expressions are visibly different in the montage (closed smile eyes, wide eyes, confetti, squint, question mark).

## Performance (not measured)

No Android SDK, emulator or device exists on this machine (`adb`, `emulator` not found), so no frame rate was measured.
To measure on an emulator or device with the dev build installed, open Today, then:

```sh
adb shell dumpsys gfxinfo com.gabeinf.biblemates reset
# tap goals / pick weather / scroll for about 15 s
adb shell dumpsys gfxinfo com.gabeinf.biblemates | grep -E "Total frames|Janky frames|50th|90th|95th|99th"
```
