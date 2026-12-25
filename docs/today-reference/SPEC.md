# Today tab: 1:1 spec (Biblemates)

Source of truth: (1) `screens/*.png` (true 299:647 renders), (2) `reference/today.template.html` + `today.css` + `today.wire.js` + `pines.js` + `shared.css` + `icons-and-nav.js` (exact markup, px values, behavior), (3) this file. Code wins over this file; flag conflicts. Live lab: https://claude.ai/artifact/1QhDtMkgmgBhZ2pY34ReR9 (Today is screen 1, tab "Today").
All px are in a 299 x 647 design space; scale by `screenWidth / 299`. Font Rubik. Seeds use the almond icon, never a coin.

## Layers (top to bottom)
1. **Valley scene** (full-screen 299x647 SVG): dusk sky gradient `#2A2A74` to `#9A5A8C` (55%) to `#F6B26B` over the top 170; warm glow radial `#FFE9A0`; stars `#FFF3C4`; pale sun disc at (150,126) r15; two ridge layers `#6B5A9A` and `#4D7B5C` forming a V that opens to the sun; meadow gradient `#579A3C` to `#83B265` from y146; front grass lip `#5E9A47`; stream `#9AD9E8` (85%) on the left edge with a dashed white highlight, kept out of the middle. Exact paths in the template.
2. **Pines** (`pines.js`): only the side trees (x < 110 or x > 205), sorted back to front, each a layered pine with a ground shadow ellipse. Nothing in the middle lane.
3. **Menu icon** top-left at (10,58): 23x17 three-bar icon. Not wired in the lab (see Decisions).
4. **Main Rive sheep** left 82, top 102, 135x130 (state machine `Sheep`, input `mood`), driven by the moods below.
5. **Today's Path card** left 12, top 236, 275x104, radius 14, bg `#5F9249`, white text: title "Today’s Path" (11.5/700) left, period label right ("Good morning" / "Midday" / "Afternoon" / "Evening rest"). A U-shaped dotted arc (`M22 20 Q137.5 58 253 20`, dots `#3F6E2E`) with the yellow `#FBD05A` progress stroke over it. Four nodes on the arc (25px, white 2.5 border): the sheep-head marker (starts at t=0), three stops (sunrise t=.2, sun t=.5, moon t=.8) that turn gold `#F8C540` once passed, and the end node "?" (t=1) that turns gold and pulses at 3 of 3. Node center = point on the arc at t; marker moves with a 0.6s ease. Message bar (left 4, right 4, top 82, h 20, one line, never wraps): text per state below.
6. **"How’s your heart?" strip** left 12, top 346, 275x34: label plus five weather buttons (26px circles: Sunny, Partly cloudy, Cloudy, Rainy, Stormy). Selected = white circle with a 2px `#FBD05A` ring. Icons are the inline SVGs in `today.wire.js`.
7. **Goals header** left 19, top 387: calendar icon, "{n} goals left for today!" (singular "1 goal left for today!", "All done for today!" at 3), sliders icon at right.
8. **Three goal cards** tops 408 / 462 / 516, 275x50, white, radius 14, soft bottom shadow, colored left edge tab (`#F6C443`, `#F29A4A`, `#6C7BD9`): icon tile 32x32, title + time tag line, "5 [almond]", check button 34x30 (`#F1F1F1`, hard shadow). Defaults: "Read Psalm 23 / Morning · 3 min" (book), "Pray for a friend / Midday · 1 min" (pray), "Show love to someone / Evening · anything counts" (heart). Done: card opacity .7, strikethrough title and tag, check button green `#5DAE48` with `#438832` shadow and white check.
9. **Tab bar**: Today active, bar bg `#8FB873F2`, label color `#3E6530`, red badge "1" on Quests. Shared component; only colors change.
Entrance: elements fade/rise (12px, 0.32s `cubic-bezier(.23,1,.32,1)`, 45ms stagger).

## States and copy (n = goals done)
| n | period label | path message | sheep marker t |
|---|---|---|---|
| 0 | Good morning | Read, pray, love. Three small steps today. | 0 |
| 1 | Midday | Morning Word is in. He goes ahead of you. | .2 |
| 2 | Afternoon | Halfway. The sun is high and you are not alone. | .5 |
| 3 | Evening rest | You reached the evening. A star is waiting for you. | .8, end node gold and pulsing |
Progress stroke length = marker t (0, 20, 50, 80 of 100). Stops with index < n are gold.
Weather messages (replace the path message until the next goal change): Sunny "Glad to walk with you in the sun, baa!" · Partly cloudy "A little cloud never hid the sun for long." · Cloudy "Clouds pass. He stays." · Rainy "Even in the rain, he restores my soul." · Stormy "I am right here. You are not alone in the valley." All fit on one line at 267px; keep it that way (the original lab copy wrapped and was shortened).

## Sheep moods (cancel any pending reset when a new mood starts)
Moods: 0 idle, 1 happy, 2 excited, 3 celebrate, 10 jump, 11 thinking, 13 encouraging. Goal completed (n<3): jump (10), then after 2.3s encouraging (13) if n==2 else happy (1), then idle. Third goal: celebrate (3). Weather: Sunny happy, Partly idle, Cloudy thinking, Rainy encouraging, Stormy encouraging; back to idle after 2.6s.

## Decisions (the lab is a prototype; these are required in the app)
- Goals come from real data (the daily plan), not the three fixed samples. Titles, icons, time tags and reward come from data; the layout stays the same for 1 to 3 goals (cards keep their slots, empty slots hidden).
- A goal completes once per day and awards 5 seeds once, idempotently (now 1 mixed seed, see `docs/specs/pasture-gifts.md`). The lab toggles done/undone on tap; the app does not undo (tapping a done goal is a no-op). Intentional deviation, list it in the PR.
- "Read Psalm 23" completes from the real reading event, not only a tap; self-reported goals ("Pray for a friend", "Show love to someone") complete on tap.
- The heart-weather choice is saved per day and restored on reopen. It does not change other screens yet (Pasture sky tint is a later feature, out of scope).
- Menu icon and goals-header sliders icon are not wired in the lab: open the existing menu / goal settings if the app has them, otherwise render them inert with accessibility labels and list it in the PR.
- Period label and marker follow completed goals (as above), not the clock.
- Today's goals and the Quests "Daily" quests are separate lists in the lab (different items). Keep them independent unless the repo already links them; both pay seeds into the single seed balance.
- Required beyond the lab: haptic on completing a goal and on the third, reduce-motion disables the entrance stagger, end-node pulse and marker animation, accessibility labels and roles for every control, 130% text scale without clipping, loading, error and offline states that reuse existing app patterns.

## Screenshot index
01 initial (0 of 3) · 02 Rainy selected, 0 of 3 · 03 1 of 3 · 04 2 of 3 (Rainy still selected) · 05 3 of 3, Evening rest · 06 3 of 3 with Sunny selected.
