# Circle tab: 1:1 spec (Biblemates)

Source of truth: (1) `screens/*.png`, (2) `reference/circle.template.html` + `circle.css` + `circle.wire.js` + `shared.css` + `icons-and-nav.js` (exact markup, px values, behavior), (3) this file. Code wins over this file; flag conflicts. Live lab: https://claude.ai/artifact/1QhDtMkgmgBhZ2pY34ReR9 (Circle is screen 8 / tab "Circle").
All px are in a 299 x 647 design space; scale by `screenWidth / 299`. Font Rubik. Seeds use the almond icon.

## Layers (top to bottom)
1. **Dusk scene** 299x262: sky gradient `#241B55` to `#7A3F86` (55%) to `#F29C5B`; stars/sparkle `#FFE27A`; hills `#3A2F6E` and `#4E6B4A`; ground ellipse `#5C8250`; warm glow radial `#FFB45A` (75% to 0). Exact paths in the template.
2. **Campfire** at (150, 224): log pair, three layered flames (`#F0883E`, `#FFB84D`, `#FFE9A8`) flickering (alternate scale/skew loop, 1.1s / .8s / .65s). At 6 of 6 lit the flames scale 1.25 (bonfire).
3. **Three Rive sheep** (state machine `Sheep`, input `mood`): "You" left 8 / top 128 / 104x100, main, starts idle (0); a friend left 188 / top 130 / 100x98, mood 1, warm tint (sepia .55, saturate 1.5); a sleeper left 100 / top 108 / 82x80, mood 5 (sleepy), darkened (brightness .62). Tints are CSS filters in the lab; reproduce with whatever the shipped rig supports (style/color input, or a tint overlay) and list the approach used.
4. **Chip** top 20, centered: black 50% pill, clock icon, "Day 12 together" (10/700 white). **Title** top 46, centered, "THE EVENING CIRCLE", 21px, 800 italic, white with 3.5 outside stroke `#1D1D2B`.
5. **Panel** top 246 to bottom, radius 16 16 0 0, bg `#F3E7CF`.
6. **Tonight's fire card** left 12, top 258, 275x52, white, radius 13: flame tile 34x34 `#FFE9C8` at (10,9); title left 54 top 9 (11.5/700 `#3D3D3D`); subtitle left 54 top 26 (8.5/500); six flame pips in a 3-column grid at right 10 / top 12 (18x14 cells, 15px icons): unlit opacity .25 grayscale, lit full with a pop (scale .3 to 1, .45s). Copy: "Tonight’s fire" / "{n} of 6 shepherds have lit it"; at 6: "Bonfire night" / "Everyone is here. Bonfire!".
7. **Members row** left 12, top 320, 275x56, six items (You, Rachel, Gideon, Naomi, Ezra, Lydia; initial lit: first four): 36px circular avatar with the sheep-head icon, 2.5px gold ring when lit plus green tick badge (14px, bottom-right), or sleeping (ring `#D8CCB0`, grayscale, opacity .85, gray "z" badge 13px at top-right); names 8.5/600 below. Per-member head tints are in `circle.wire.js` (`tint`).
8. **Prayer wall card** top 384, h 92: title "Prayer wall", red "2 new" tag, body "Pray for my exam on Friday, I’m nervous but trusting.", three stacked small heads + "Rachel · 3 prayed", green hard-shadow button "I prayed" (done: `#E5F2CE`, "Prayed  +5", count becomes 4).
9. **Cheer card** top 484, h 72: "Got the job! God opened the door.", head + "Gideon · 5 cheers", gold button "Cheer" (`#F2B632`, shadow `0 3px 0 #C98F12`, text `#5A3D00`); done: "Cheered", `#FFF0C8`, count 6.
10. **Toast** top 222, centered pill (dark purple), fades in 0.3s, auto-hides after 2.2s.
11. **Tab bar**: Circle active, bar bg `#EADCC0F2`, label color `#7A5C2E`, red badge "1" on Quests. Shared component; only colors change per screen.

Entrance: elements fade/rise (12px, 0.32s `cubic-bezier(.23,1,.32,1)`, 45ms stagger).

## Behavior (see circle.wire.js)
- Tap a lit member: toast "{name} lit the fire" (You: "You lit the fire at 7:40 am"); main sheep happy 1.5s then idle.
- Tap a sleeping member: toast "Bleat sent to {name}", main sheep excited (2) 1.6s; after 1.8s that member lights, pips and card update, toast "{name} lit the fire!". If now 6 of 6: celebrate (3) for 3.2s; else happy then idle.
- "I prayed": button to done state, count +1, toast "Rachel will see you prayed", main sheep proud (8) 2.6s then idle. **This is the event that completes the Circle quest on the Quests tab (5th daily quest).**
- "Cheer": done state, count +1, toast "Gideon felt that", main sheep excited 2.2s.
- Moods: 0 idle, 1 happy, 2 excited, 3 celebrate, 4 sad, 5 sleepy, 6 surprised, 7 determined, 8 proud, 9 peek, 10 jump, 11 thinking, 12 curious, 13 encouraging. Cancel any pending reset when a new mood starts.
- Real app: members, who-lit, prayers and cheers come from the Circle backend (the repo already has Circle realtime code); the lab values are sample data. Lighting the fire counts toward the weekly "Light the Circle fire" quest.
- Required beyond the lab: haptics on pray/cheer/light, reduce-motion disables flicker and entrance stagger, accessibility labels on every member and button.

## Screenshot index
01 initial (4 of 6 lit) · 02 bleat toast on a sleeping member · 03 5 of 6 after that member lights · 04 after "I prayed" · 05 after "Cheer" · 06 6 of 6 bonfire (shows final states and "Lydia lit the fire!" toast).
