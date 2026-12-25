# Quests tab: 1:1 spec (Biblemates)

Source of truth, in this order: (1) `screens/*.png` (6 key 3x renders), (2) `reference/quests.template.html` + `quests.css` + `quests.wire.js` + `shared.css` (exact markup, pixel values, behavior), (3) this file. If this file and the code disagree, the code wins; tell the user.
Live lab: https://claude.ai/artifact/1QhDtMkgmgBhZ2pY34ReR9 (Quests tab is screen 3, "3 · Quests").

## Design space
- All numbers are px in a **299 x 647** design frame. In the app: `u = screenWidth / 299`; every x, y, width, height, radius, font size and shadow is multiplied by `u`. Positions are absolute from the top; the tab bar is anchored to the bottom (81u tall, includes the home-indicator area). The panel (mint sheet) extends to the bottom on any height.
- Font: **Rubik** (500, 600, 700, 800 italic for outlined titles). Seeds use the almond icon (`ALM` in icons-and-nav.js), never a coin or circle.

## Layers, top to bottom
1. **Header scene** (0..190): night-sky SVG `299x190` (colors in template): bg `#3B4A93`, top band `#1F2766` h40 with grid lines `#2E3A82`, gold stars/sparkle `#FFE27A`, green hill `#6E9E52` (path `M0 128 Q75 104 150 124 T299 116 V190 H0Z`).
2. **Two Rive sheep** (state machine `Sheep`, number input `mood`, trigger `hop`; file `assets/biblemates-sheep.riv`, artboard background must be transparent, no watermark):
   - Friend sheep: left 96, top 90, 84x82, fixed mood `happy`(1).
   - Main sheep: left 176, top 70, 112x110, starts `excited`(2); driven by `mood()` below.
3. **Time chip** left 16, top 20: black 69% pill (`#000000b0`), clock icon + "20 hrs 11 min left" (10px/700, white, padding 3x10). Make it a real countdown to the daily reset (local midnight).
4. **Title** "QUESTS" left 16, top 50, 27px, weight 800 italic, white fill with a 3.5px `#1D1D2B` outside stroke (paint-order stroke), left-aligned.
5. **Subtitle** left 16, top 92, 10px/600 white, text shadow `0 1px 2px #0006`. Copy by segment: Daily "Your flock grows with every quest." / Weekly "Slow and steady wins the pasture." / Season "A story you walk together."
6. **Panel** top 160 to bottom, radius 16 16 0 0, bg `#C9E2C9`.
7. **Segmented control** left 12, top 172, 275x30, radius 99, bg `#ffffff8c`, padding 3, gap 3. Buttons flex 1, 11px/600, color `#4C6B50`; active: bg `#fff`, color `#2F5C36`, shadow `0 2px 0 #00000014`. Season has a 6px red dot (`#E0483E`) at right 11, top 6 (shown until the user has opened Season).
8. **Body** (one of three, see below).
9. **Tab bar**: 6 tabs Pasture, Quests, Today, Circle, Bible, Me; Quests active (bg `#ffffff38`, radius 12, 53 tall); bar bg `#BEDCBEF5`, label color `#3E6B45`, labels 8.5px. Red 14x14 badge ("1") top-right of the Quests icon when a quest is claimable/open. Icons in `reference/icons-and-nav.js`. Tab bar is a shared component; per-screen only colors change.

## Daily body
- **Harvest hero**: left 12, top 210, 275x74, radius 13, white. Basket icon at left 9, top 12. Title "Today’s Harvest" left 72, top 8 (11.5/700 `#3D3D3D`). Message left 72, top 24 (9/500 `#7A7A7A`). Progress bar left 72, top 57, 193x8, radius 9, track `#E8EFE0`, fill gradient `#8BC96B` to `#F6C443`, fill width animates 0.6s `cubic-bezier(.23,1,.32,1)`; fill = done/5.
- **Crates** (26x26, radius 9) sit on the bar at fractions 0.4, 0.8, 1.0 (x = 72 + 193*f - 13, the last one -4 more), top 36; amounts "+10", "+20", "+40" below in 7.5/700 `#8A8A8A`. Thresholds 2, 4, 5 quests. States: locked (opacity .55, bg `#F1F1F1`), ready (bg `#FFE9A8`, 2px ring `#F6C443`, pulsing scale 1 to 1.12, 1.2s loop, tappable), claimed (bg `#E5F2CE`, no ring, opacity 1).
- Message: n<5: "{k} more quest(s) to open the next crate" (k = next threshold - n; singular "quest" when 1); n>=5: "Every crate is yours today!".
- **Quest cards** 2x2, each 136x100, radius 14, white, shadow `0 2px 0 #00000012`. Lefts 12 / 151; tops 290 / 396. Content: icon tile 32x32 radius 11 at (10,10) with colors per quest; reward "5 [almond]" right 9, top 14 (10/600 `#777`); title left 10, right 8, top 48 (11/600, line 13); progress pill left 10, bottom 11, 78x14, bg `#EFEFEF`, text "0 / 1" (8.5/500 `#999`); action button right 8, bottom 7, 34x26, radius 10, bg `#F1F1F1`, hard shadow `0 3px 0 #DADADA`, arrow icon. Quests and tile colors: Read Luke 2 `#FFE4B0` (book), Answer one question `#D8EAFB` (spark), Memorize a verse `#6C7BD9` (spark), Practice gratitude `#A9D4F5` (pray).
- **Done card**: bg `#E5F2CE`; the icon tile becomes the green scalloped check badge (no tile bg); title strikethrough color `#5DAE48`; progress pill and button hidden.
- **Circle quest card** (wide): left 12, top 502, 275x52, radius 14, bg `#FFF3D6` (done: `#E5F2CE`, strikethrough title). Gold flame tile `#F6C443`, title "Pray for Rachel’s exam", subtitle "Circle quest · 5 seeds" (8.5/500 `#8A8A8A`), button "Circle" (44x28) navigates to the Circle tab. It completes only when the user taps "I prayed" on Circle (event from that screen). Counts as the 5th daily quest.
- Entrance: each element fades/rises (opacity 0 to 1, translateY 12 to 0, 0.32s `cubic-bezier(.23,1,.32,1)`), stagger 45ms by index.

## Weekly body (top 212, cards 275x68, gap 8)
Cards: "Read the Word 5 days" 4/5 (80%, tile `#FFE4B0`), "Pray 3 times" 2/3 (66%, `#A9D4F5`), "Light the Circle fire 5 nights" 3/5 (60%, `#F6C443`). Each has a 10px progress bar (track `#EFEFEF`) under the title and a reward button on the right "25 / 15 / 30 [almond]". Footer note at top 446: "Weekly quests reset on Sunday evening" (9.5/600 `#5A7A5E`, centered).

## Season body
(Superseded by docs/specs/season.md; this card, without its button, shows only on a server without seasons.) Blue card top 212, 275x118, bg `#3B4A93`: "The Road to Bethlehem" (13/700 white), "9d 21h left · stop 6 of 14" (9.5 `#C9D1FF`), progress 43% fill `#FFD75E` on `#ffffff33`, "View Event" button (28 tall, `#5AA5D8`, shadow `0 3px 0 #3C7FAE`, white text) that opens the season popup. Footer at top 344: "New season stops unlock as the flock keeps walking".

## Behavior
- **Replaced by `docs/specs/pasture-gifts.md`.** Daily seed rewards: 5 per quest; crates +10 (2 quests), +20 (4), +40 (5). Claiming a crate adds seeds to the global seed balance (single source of truth shared with Pasture).
- Mood (main sheep): idle(0) default. Segment switch: excited(2) if Season else happy(1), back to idle after 1.6s. Quest completed (not the 5th): jump(10) then excited(2) after 2.3s then idle. Fifth quest or crate claimed: celebrate(3) for 2.4s then idle. Never leave a mood stuck: cancel the pending reset when a new mood starts.
- Moods: 0 idle, 1 happy, 2 excited, 3 celebrate, 4 sad, 5 sleepy, 6 surprised, 7 determined, 8 proud, 9 peek, 10 jump, 11 thinking, 12 curious, 13 encouraging.
- Tapping a quest's arrow in the lab simulates completion. In the app each quest deep-links to its real task (Read Luke 2 opens the Bible reader at that chapter, and so on) and completes from the real event.
- Not pictured but required: haptic tap on complete and crate claim; reduced-motion setting disables the entrance stagger and the crate pulse; accessibility labels on every button.

## Screenshot index
01 Daily initial (2/5, crate 1 ready) · 04 Daily 4/5, Circle quest done, crate 2 ready · 06 Daily all done, all crates claimed · 07 Weekly · 08 Season · 10 Circle after "I prayed" (source of the Circle quest event).
States not pictured (3/5 and 5/5 with crate 3 ready, crate-claimed) follow from the rules above: ready crate = gold ring and pulse, claimed crate = green `#E5F2CE`.
