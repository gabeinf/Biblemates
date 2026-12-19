# T3 Code: Circle tab, 1:1 with the Design Lab (one autonomous run)

Setup: copy this folder to `docs/circle-reference/` in the repo (commit on its own branch `circle/00-reference`, merge it), then paste the prompt below.

```
Build the Circle tab 1:1 with docs/circle-reference/. Work autonomously, no questions; make the safest call and record it in the PR. SPEC.md and the screenshots are the source of truth; reference/* has exact px values and behavior. All px are in a 299 x 647 design space, scaled by screenWidth / 299. Don't invent visuals, copy, colors or features.

1. Recon: inspect the repo. Reuse what the Quests tab already shipped (design scale hook, OutlinedTitle, cards, hard-shadow button, entrance hook, sheep mood hook, tab bar, icons) and the existing Circle realtime/data code. Add only what is missing.
2. Build the static screen to match screenshot 01: dusk scene SVG, campfire with flicker, three Rive sheep (use the shipped biblemates-sheep.riv; don't overwrite it; for the per-sheep tints use whatever the rig supports, otherwise a tint overlay, and note which), chip, outlined title, panel, Tonight's fire card with six pips, members row (lit and sleeping), Prayer wall and Cheer cards, toast, tab bar with Circle active (bg #EADCC0F2, text #7A5C2E).
3. Behavior per SPEC.md and circle.wire.js: light fire, bleat a sleeping member, pray, cheer, bonfire at 6 of 6, sheep moods, toasts, haptics, reduce-motion, accessibility labels. Use real Circle data where the repo has it; otherwise typed sample data behind one clearly named source with a TODO.
4. Events: "I prayed" must emit the event that completes the Circle daily quest on the Quests tab (replace that stub), and lighting the fire must feed the weekly "Light the Circle fire" quest (replace that stub). Add unit tests for both, plus the 6-of-6 rule.
5. Fix the useCircleRealtime crash ("cannot add postgres_changes callbacks after subscribe()") if it blocks this screen; keep the fix minimal and tested.
6. Audit: render screenshots 01-06 states at 393 and 360 wide, compare against the reference at the same scale (note: these reference PNGs are true 299:647), list every difference above 1u, fix them all, and save a short AUDIT.md with before/after numbers. Remaining deltas only if explained.
7. Run pnpm verify and fix failures. Don't force push. Don't apply any migration to a remote database.
8. Create the chore issue if needed, push a branch, open a PR with Closes #N (list known gaps: tints approach, anything unverified on device), and once required checks are green merge to master using the repo's usual method. Don't bypass checks; if blocked, fix it or stop and report.
9. Reply with the PR link, merge commit, checks run, and what's still open.
```
