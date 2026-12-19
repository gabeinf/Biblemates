# Quests 1:1 audit (Round 3)

Reference: `docs/quests-reference` (SPEC.md, `reference/quests.css`, `quests.template.html`, `quests.wire.js`, `screens/*.png`).
Build: branch `feat/quests-tab-298`, web export, Chromium. Reproduce with `node scripts/quests-audit.mjs before|after`
(spec: `e2e/quests-audit.spec.ts`, not part of `pnpm verify`).

## How it was measured

For each reference state (screenshots 01, 04, 06, 07, 08) at **393** and **360** px wide, the audit seeds the quest store,
renders the Quests tab with a clock fixed to 03:48 (the reference chip reads "20 hrs 11 min left"), and compares **every
element** against the reference code: position and size (in reference px, `u = width / 299`), background, radius, font
size, font family, text colour, copy, strike-through, opacity, icon size, hard-shadow offset and colour, progress fill
width, crate ring. Tolerance is 1u (colours: 1 per channel). That is about 60 checks per state.

It also diffs each capture against the reference PNG. The reference PNGs are the 299 x 647 frame **stretched** to
1032 x 2292 (rows are 2.6% taller than columns), so the diff resamples rows by 1.0264 before comparing.

Captures: `audit/before/` (before the fixes below) and `audit/after/`, both widths, halved to 516 px wide.

## Result

| State                                     | Width     | Deltas before | Deltas after             |
| ----------------------------------------- | --------- | ------------- | ------------------------ |
| 01 Daily, 2/5, crate 1 ready              | 393 / 360 | 4 / 4         | **0 / 0**                |
| 04 Daily, 4/5, Circle done, crate 2 ready | 393 / 360 | 5 / 5         | **0 / 0**                |
| 06 Daily, all claimed                     | 393 / 360 | 6 / 6         | **0 / 0**                |
| 07 Weekly                                 | 393 / 360 | 3 / 3         | 1 / 1 (explained, below) |
| 08 Season                                 | 393 / 360 | 4 / 4         | 2 / 2 (explained, below) |

### Fixed

| Delta                           | Was                                                                                       | Now                                                   | Where             |
| ------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------- |
| QUESTS title position           | text 1.74u right and 1.75u low of (16, 50) because the outline padding sat inside the box | at (16, 50)                                           | `OutlinedTitle`   |
| Done-card check badge           | squashed to 42 x 32 by its 32 x 32 tile                                                   | 42 x 42                                               | `CheckBadge`      |
| Book icon                       | 27u                                                                                       | 26u (spark and pray 27u, flame 22u, per the icon set) | `QuestGlyph`      |
| Basket and crate icons          | drawn at 1x, so 25% and 15% too small                                                     | scaled by `u`                                         | `Basket`, `Crate` |
| QUESTS title rendering          | doubled and black on web (SVG text layers)                                                | white fill, dark outline, one word                    | `OutlinedTitle`   |
| Locked crate "+20 / +40" labels | full strength                                                                             | fade with their crate (opacity .55)                   | `CrateButton`     |
| Left sheep vs subtitle          | friend sheep at y 90 crowded the subtitle                                                 | y 100 (10u lower)                                     | `QuestsHeader`    |
| Crate icon size                 | 24 x 22u, from the reference code                                                         | 27.6 x 25.3u (+15%)                                   | `Crate`           |

The crate icon is the one place the reference PNG and the reference code disagree: the code says `width="24" height="22"`,
but the PNG draws the crate about 15% larger (its brown crate area is 20.0u wide; ours is 20.3u at 27.6u). The audit now
expects the PNG's size.

Checked and already matching, at both widths: chip, subtitle, segmented control and its active pill, Season dot, hero,
basket, message, bar and fill, all three crates (position, size, face colour, ring, label), all four quest cards (card,
tile, glyph, reward, title, pill, arrow button, shadow plate), the Circle card (done and pending), the three Weekly cards,
the Season card, and both footer notes. No element is off by more than 1u in any state.

### Remaining deltas, each explained

| Delta                                                       | Why it stays                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 07: "Pray 3 times" fill is 106u, the reference 104.9u (66%) | Real progress is 2 of 3 = 66.7%. The reference hard-codes 66%.                                                                                                                                                                                                                            |
| 08: Season dot is absent                                    | SPEC: "clear the Season dot once opened". The reference screenshot is static and keeps it. Daily and Weekly show it.                                                                                                                                                                      |
| 08: "16d 20h left" vs "9d 21h left"                         | Live countdown to the season end. The reference text is a static mock.                                                                                                                                                                                                                    |
| Tab bar: 4 tabs, not 6                                      | Decision made before Round 1: Quests is added as a 4th tab. Not compared.                                                                                                                                                                                                                 |
| Sheep art                                                   | The lamb is the app's `LambView` (static art on web, Rive on device) and not the lab canvas. Its `mood` stays a no-op: the shipped `.riv` has `mood` as a state-machine input, not a ViewModel property, and the 0.5 runtime drives only ViewModel properties (see README, "Quests tab sheep mood").                                                                                                    |
| QUESTS outline weight                                       | The reference PNG shows the stroke eroding the glyph (about 1.75u dark inside the letters, so dark/white pixel ratio 0.85 vs ours 0.61). The CSS says `paint-order: stroke fill`, which keeps the letters whole, and that is what we draw. React Native cannot stroke text over its fill. |
| Reference size                                              | SPEC says a 299 x 647 frame. The PNGs are that frame stretched to 1032 x 2292, hence the 1.0264 resample above.                                                                                                                                                                           |

### Pixel diff against the reference (393 wide, mean absolute RGB difference 0-255)

| State | Header (0-105u) before / after | Segmented | Content (208-556u) before / after |
| ----- | ------------------------------ | --------- | --------------------------------- |
| 01    | 20.8 / 16.9                    | 7.5       | 10.0 / 10.0                       |
| 04    | 22.9 / 19.0                    | 7.5       | 9.5 / 9.3                         |
| 06    | 20.9 / 17.0                    | 7.5       | 9.0 / 8.9                         |
| 07    | 20.9 / 17.0                    | 7.4       | 6.5 / 6.5                         |
| 08    | 20.4 / 16.6                    | 7.6       | 4.6 / 4.6                         |

The header is dominated by the sheep art, the sky sparkles and the title outline. The rest is text anti-aliasing.

## Polish

- **Haptics:** a success haptic when a quest finishes, wherever the user is when it happens (`quest-events.ts`), and when a crate opens.
- **Reduce motion:** entrance stagger, crate pulse and the harvest-fill animation are off, and the sheep falls back to static art.
- **Accessibility:** the segmented control is a tablist of tabs with the selected one marked; the title is a heading; the harvest and season bars are progress bars with min, max and value; every crate says its seeds and whether it is locked, ready or opened; quest arrows are buttons ("coming soon" and disabled for quests with no screen yet); crates have a larger tap area.
- **Text size up to 130%:** text scales to 130% and no further (`MAX_TEXT_SCALE`), line heights grow with it, and fixed-height boxes (card titles, hero message, Circle card, Season card) wrap to a set number of lines and shrink back to fit instead of overlapping.

## Not verified

- **60 fps on a mid-range Android phone with both Rive views running: not measured.** No Android device or emulator is available here (`adb` and the Android SDK are missing), and the iOS simulator's frame rate says nothing about a mid-range Android CPU. To measure it: run a release build on the phone, open Quests, and read `adb shell dumpsys gfxinfo com.gabeinf.Biblemates framestats` (janky-frame share and 90th/99th percentile frame time), or use Perf Monitor with both sheep visible.
- **130% text on a real device: not verified.** The web export has no system font scale. The layout is defended in code and covered by unit tests of the scaling, but nobody has looked at it at 130% on a phone. A native iOS build was made, but the simulator's signed-in session crashes the main layout on a Realtime error before the Quests screen can show (`cannot add postgres_changes callbacks ... after subscribe()`, from `useCircleRealtime`, code this branch does not touch), and the simulator could not be driven past its "Open in Biblemates?" prompt.
- **Haptic feel and Rive mood playback** need a phone.
