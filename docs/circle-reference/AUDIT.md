# Circle 1:1 audit

Run: `node scripts/circle-audit.mjs after` (builds the web export, then `e2e/circle-audit.spec.ts`). It walks the reference's six states
(01 initial, 02 bleat, 03 a member lit, 04 prayed, 05 cheered, 06 bonfire) at **393 and 360** wide on a true 299:647 screen, captured 1032 px wide
like the reference PNGs, measures ~60 elements per state in design units (u = width / 299: position, size, radius, font family and size, color,
text, hard-shadow plate offset and color) and diffs each capture against the reference per band.

## Result: 12 renders (6 states x 2 widths), 0 deltas above 1u

| state | width | deltas > 1u | sky+chip+title meanDiff | sheep+fire meanDiff | fire card+members meanDiff | wall+cheer meanDiff |
| --- | --- | --- | --- | --- | --- | --- |
| 01-initial | 393 | 0 | 11.45 | 27.62 | 6.37 | 7.7 |
| 01-initial | 360 | 0 | 11.63 | 27.87 | 6.57 | 7.46 |
| 02-bleat | 393 | 0 | 11.45 | 28.71 | 6.37 | 7.7 |
| 02-bleat | 360 | 0 | 11.63 | 28.97 | 6.57 | 7.46 |
| 03-5of6 | 393 | 0 | 11.45 | 28.55 | 6.29 | 7.7 |
| 03-5of6 | 360 | 0 | 11.63 | 28.68 | 6.46 | 7.46 |
| 04-prayed | 393 | 0 | 11.45 | 28.58 | 6.29 | 7.77 |
| 04-prayed | 360 | 0 | 11.63 | 28.66 | 6.46 | 7.48 |
| 05-cheered | 393 | 0 | 11.45 | 29 | 6.29 | 7.92 |
| 05-cheered | 360 | 0 | 11.63 | 29.24 | 6.46 | 7.64 |
| 06-bonfire | 393 | 0 | 11.45 | 29.14 | 6.67 | 7.92 |
| 06-bonfire | 360 | 0 | 11.63 | 29.36 | 6.69 | 7.64 |

meanDiff is the mean absolute RGB difference (0-255) against the reference. Captures: `audit/*.png` (01 and 06 at 393, 01 at 360); all 12 plus JSON land in `artifacts/circle-audit/after/`.

## Before / after
The measuring spec only existed once the screen was built, so there is no "before" run of it. What the audit and the simulator did find, and was fixed before the final run:

| found | before | after | how found |
| --- | --- | --- | --- |
| title "THE EVENING CIRCLE" | left-aligned and clipped on the right once Rubik loaded late (stale text measure) | centered at 149.5u (+-1), screen draws nothing but the sky until the fonts are loaded | iOS simulator `evidence/circle-ios-sim-before-fixes.png` |
| member head tints | by position 0..4 (Rachel sepia, Gideon dark) | the lab's order per position (You 0, Rachel 2, Gideon 1, Naomi 4, Ezra 3, Lydia 0) | simulator vs screenshot 01 |
| "3 new" on the prayer wall | answered prayers were counted as requests | "2 new": answered prayers leave the wall (SQL + pgTAP test) | simulator vs screenshot 01 |
| fire card shadow | separate plate outside the card (not measurable) | card shell with the 2u plate inside, same as Quests | audit spec |
| audit helper | `#fff` parsed as rgb(255,15,NaN): 6-7 false color deltas per render | 3-digit hex expanded | first audit run |
| pixel diff | compared captures of different pixel widths | device scale factor set per width so both are 1032 px | first audit run |

## Remaining differences (explained)
- **Sheep art on the web export.** The web build has no Rive runtime, so it draws the app's static lamb art; the reference (and the iOS build) uses the Rive sheep. This is the whole "sheep + fire" band diff. The native sheep, moods and tints are proven on the iOS simulator instead (`evidence/rive-moods-ios-sim.png`, `rive-tints-ios-sim.png`).
- **Text weight.** Rubik (the spec's font) renders heavier than the face the lab's screenshots were rendered with. Family, size and color match the spec and are asserted.
- **Title outline.** The reference uses a 3.5u CSS text stroke; React Native has none, so (like Quests) it is eight offset copies. Size, position and color match.
- **Tab bar.** The app's shared tab bar has 5 tabs with Ionicons (Pasture, Quests, Today, Circle, Study); the reference draws 6 custom icons (it has Bible and Me). Colors on this screen match (`#EADCC0F2`, `#7A5C2E`, active `#ffffff38`). Same decision as Quests ("4 tabs, not 6"). The red Quests badge shows only while a crate is ready. **Superseded (#308):** the shared bar now has exactly 5 tabs (Pasture, Quests, Today, Circle, Study; Bible and Me are not tabs), with the handoff's SVG icons, flat Today and per-screen tints for all five.
- **"1 new" after praying** (states 04-06). The lab keeps "2 new"; here the count is real, so it drops when you pray.
- **Bonfire flames.** SPEC says they scale 1.25 at 6 of 6, but the lab's CSS animation overrides that transform and screenshot 06 shows the fire unscaled. The code scales to 1.25 as the SPEC says (native only; the web audit runs with reduced motion).

## Simulator render
Captured and checked by eye on an iPhone 17 Pro Max (440 pt wide): Circle with real Rive sheep, tints, moods, tab bar tint (`evidence/circle-ios-sim-before-fixes.png`, taken before the three fixes above). **Not re-captured after the fixes, and no native tap-through** (see PR "Unverified"): the shared simulator was needed by another session, so the native run stopped there.

## Performance
No Android emulator or device here. To measure frame rate on Circle (three Rive views + flicker) on a device:
```
adb shell dumpsys gfxinfo com.gabeinf.Biblemates reset
# use the Circle tab for 30 s
adb shell dumpsys gfxinfo com.gabeinf.Biblemates framestats | head -40   # janky frames, 50/90/95th percentile
```
