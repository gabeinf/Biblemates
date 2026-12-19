# T3 Code: Today tab, 1:1 with the Design Lab (one autonomous run, end to end)

Setup: copy this folder to `docs/today-reference/` in the repo, commit it alone on `today/00-reference` and merge it, then paste the prompt below.

```
Build the Today tab 1:1 with docs/today-reference/, working end to end: UI, data, events, tests, device proof, PR, merge. Work autonomously, no questions; make the safest call and record it in the PR. SPEC.md and the screenshots are the source of truth; reference/* has exact px values and behavior. All px are in a 299 x 647 design space, scaled by screenWidth / 299. Don't invent visuals, copy, colors or features. Never claim something works unless you ran it and have evidence (command output or a screenshot); anything you could not run goes in an "Unverified" list in the PR, never in a "done" list.

PHASE 0, prove the ground (before feature code)
a. Read CONTRIBUTING, the PR template and the `guidelines` check so the issue, PR body and commit format pass first time.
b. Get the app running on the iOS simulator (and an Android emulator if one exists), signed in, and open the CURRENT Today, Quests and Circle tabs. If any crash blocks reaching them (e.g. useCircleRealtime "cannot add postgres_changes callbacks after subscribe()"), fix the root cause first as its own commit with a regression test. No feature work starts until a signed-in simulator reaches Today.
c. Inspect the shipped apps/mobile/assets/rive/biblemates-sheep.riv: artboards, state machines, ViewModel properties and inputs. Don't overwrite it. Make moods work FOR REAL (idle, happy, excited, celebrate, jump, thinking, encouraging): if `mood` is missing, add it with the Rive CLI to a new version of the file (keep the old one; confirm Pasture, Quests and Circle still load and animate), and prove on the simulator that each mood changes the animation. If the CLI cannot, say so and list the exact gap under Unverified. A mood call that silently does nothing is a failure.
d. Inventory what already shipped (scale hook, OutlinedTitle, cards, hard-shadow button, entrance hook, sheep mood hook, tab bar, icons, seed balance and sync/claim hooks, quest store and events) and the existing daily-goal/plan data, the Bible reader's reading-complete event, and any existing Today screen. Reuse them; list every stub that Today must replace or feed.

PHASE 1, static screen
Match screenshot 01: valley scene SVG with side pines and left-edge stream, the sheep, Today's Path card (arc, four nodes, message bar), heart strip, goals header, three goal cards, tab bar with Today active (bg #8FB873F2, text #3E6530, Quests badge). Run it on the simulator and save a screenshot next to the reference before continuing.

PHASE 2, data and server
Follow the Decisions section of SPEC.md exactly: real daily goals (1 to 3), one-way completion once per goal per day awarding 5 seeds once, completion from the real reading event for the Bible goal and from tap for self-reported goals, heart-weather saved per day. Server: validate completion and the weather write, idempotent per user per goal per local day, RLS-scoped to the user. Write migrations and database tests (double submit, day boundary, another user's goal rejected, retry after offline). Apply migrations to the LOCAL/test database only and run the tests; never apply anything to prod or any remote database. Client: optimistic UI with rollback on failure, offline queue or clear retry, correct behavior when another account signs in mid-request (reuse the Quests claim-sync pattern and its tests). States outside the lab (loading, error, offline, no goals today): reuse existing app patterns, no new visual design; list each in the PR.

PHASE 3, behavior
Implement SPEC.md states, copy and sheep moods, marker movement along the arc (ease .6s), progress stroke, gold stops, end-node pulse at 3 of 3, heart-weather selection and messages (every message must fit one line in the 20px bar at 393, 360 and 130% text scale), haptics, reduce-motion, accessibility labels and roles, 130% text without clipping. Seeds earned go through the single seed balance and must show up on Quests and Pasture.

PHASE 4, tests that prove the whole path
- Unit tests: marker/period/message table for n = 0..3, singular/plural goals-left copy, idempotent completion, no double seeds, weather persistence, day reset, rollback, account switch.
- One end-to-end spec on the repo's existing screenshot/e2e harness: sign in, open Today, check the first goal, see marker, label, message and seeds update, pick a weather, relaunch and see both persisted, complete all three goals and see the end state, then confirm the seed balance on Quests.
- Visual audit at 393 and 360 wide against screenshots 01-06 (reference PNGs are true 299:647, no compensation needed): list every difference above 1u (position, size, color, weight, radius, shadow, copy), fix all, save AUDIT.md with before/after numbers and captures. Run it on the simulator render too, not only the web export. Remaining deltas only if explained.
- Performance: if an Android emulator or device exists, measure frame rate on Today with the Rive sheep, arc animation and entrance running and report numbers; otherwise put the exact adb command in AUDIT.md and list it under Unverified.
- pnpm verify must pass.

PHASE 5, ship
Create the issue the guidelines check requires, push (no force push), open the PR with Closes #N and a body with: what was built, evidence (screenshots, test output), the Decisions you applied, the Rive result from Phase 0c, and the Unverified list. After pushing, confirm the PR exists and tell me its PR number (preview needs the PR number, not the issue number). Wait for CI; when every required check is green, merge to master with the repo's usual method. Don't bypass checks. If blocked or a check fails, fix it, or stop and report precisely what is blocking.

FINAL REPLY: PR link and number, merge commit, checks run, and three lists: Done (with evidence), Unverified, Still open.
```
