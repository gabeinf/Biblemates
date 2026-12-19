# T3 Code: Quests tab, 1:1 with the Design Lab (3 rounds)

Setup: copy this folder into the repo as `docs/quests-reference/` and merge it to master first. Send one round per fresh thread and branch; merge before the next. Paste the standing rules at the top of every round.

Standing rules:
> Reference bundle: `docs/quests-reference/`. SPEC.md and the screenshots are the source of truth; `reference/*` holds exact pixel values, icons and behavior. All px values are in a 299 x 647 design space: scale by `screenWidth / 299`. Do not invent visuals, copy, colors or features. Follow this repo's conventions (navigation, state, files, lint, tests); inspect them first. If something is ambiguous or impossible, stop and ask. End by listing every deviation from the reference, however small.

---

## Round 1: Build the static Quests screen
First inspect the repo (navigation, theming, fonts, SVG and Rive libraries, tab bar, seed store) and write a short plan in your reply, then build without waiting unless you have blocking questions.

Build, in order:
1. Foundations: color tokens from quests.css; Rubik 500/600/700 and 800 italic; a `useDesignScale()` hook (`u = width / 299`); `OutlinedTitle` (white fill, 3.5u `#1D1D2B` outside stroke, italic 800); card, hard-shadow button and almond `SeedIcon` (never a circle); all icons from icons-and-nav.js; an entrance hook (opacity 0 to 1, translateY 12u to 0, 320ms `cubic-bezier(.23,1,.32,1)`, 45ms stagger per index, honors reduce-motion).
2. The shared 6-tab bar (Pasture, Quests, Today, Circle, Bible, Me) with Quests active, bg `#BEDCBEF5`, text `#3E6B45`, red badge. Other tabs can be stubs.
3. Header: the 299x190 night-sky SVG, two Rive sheep from `assets/biblemates-sheep.riv` (state machine `Sheep`, input `mood`; friend sheep fixed mood 1, main sheep mood 2), a `useSheepMood()` hook that cancels any pending reset when a new mood starts, the time chip with a real countdown to local midnight, outlined "QUESTS" title, subtitle. Confirm the artboard background is transparent; if not, flag it and fix it in the Rive file, not with a hack.
4. Mint panel, segmented control (Daily/Weekly/Season, red dot on Season), the Daily harvest hero (basket, message, gradient bar, three crates in locked/ready/claimed styles), the 2x2 quest cards with done state, and the wide Circle quest card. Use static mock data: quests 1 and 2 done, crate 1 ready.

Match screenshot 01 exactly (and 04 and 06 for the done and claimed looks). Do not wire behavior yet.

## Round 2: Behavior, Weekly, Season, real data
1. Behavior: tapping a ready crate claims it (claimed style, seeds added to the app's single seed balance, main sheep celebrate 2.4s then idle). Completing a quest updates the card, hero fill (done/5), message, crate readiness, plays jump then excited then idle, and on the fifth plays celebrate. Segment switch plays happy (excited on Season) for 1.6s then idle and swaps the subtitle; clear the Season dot once opened. Crate thresholds 2/4/5 quests for +10/+20/+40; 5 seeds per quest.
2. Weekly and Season bodies exactly per SPEC.md (screenshots 07 and 08). View Event can go to a stub.
3. Replace mock data with a quest store: definitions, daily progress reset at local midnight, weekly reset Sunday evening, crate claims per day, season progress, local persistence, offline safe. Quests complete from real events (Read Luke 2, answer a question, memorize a verse, practice gratitude, and the Circle "I prayed" event, which completes the 5th daily quest; see screenshot 10). If a source screen does not exist yet, add a clearly named stub event and a TODO. Prevent double claims. Add unit tests for reset boundaries, crate thresholds and double-claim.

Match screenshots 04, 06, 07, 08.

## Round 3: Polish and 1:1 audit
1. Haptics on quest complete and crate claim, reduce-motion handling, accessibility labels and roles, layout safe at 130% text size, 60fps check on a mid-range Android phone with both Rive views running (report numbers).
2. Audit: render every state in screenshots 01, 04, 06, 07, 08 on a 393-wide and a 360-wide simulator, compare against the reference at the same scale, list every difference above 1u (position, size, color, weight, radius, shadow, copy), fix all of them, and give a markdown report with before/after captures and any remaining deltas. Done only when the delta list is empty or each item is explained.
