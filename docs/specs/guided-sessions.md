# Guided sessions: Today goals, Quests, and the Done / Resume loop

**Rewards changed:** a session now gives 1 mixed seed for the pasture instead of 5 seeds, see `docs/specs/pasture-gifts.md`.

Depends on: 5-tab bar (merged) and the Study handoff (plans, Reader, seeds, streak, Supabase patterns). Build after Study. Source of truth is the Design Lab (screen 13 "Session"); `lab-source/` has the exact CSS, markup, scripts, engine and the Today/Quests integration. `refs/` has true-ratio screenshots of every step type and state.

## What this is
Every Today goal and every Daily quest opens a short guided session (1 to 3 minutes): one task per screen, the sheep guide talks you through it, a gray button until the step is done, a clear Done screen, and a saved Resume if you leave halfway. One engine, many scripts.

## Screens and states
1. **Session step screen** [02, 04, 06, 16, 20, 21, 25, 26, 28]: no tab bar. Close (x), step pips, "n / N", sheep (small, left) with speech bubble, one white card with the step, bottom green button (gray until ready), optional text link under it ("Remind me later"). Background is a light tint per session color. Sheep says a new line every step.
2. **Leave sheet** [11]: appears on x only if the user has progressed or interacted. "Keep going" / "Save and leave". Leaving at step 1 untouched just closes.
3. **Done screen** [08, 17]: sheep celebrates (big, centered), outlined headline, one warm line, "Your pasture grew" strip (one sprout per session completed today, the newest grows in), "+5 seeds" and "Streak +1 / Streak safe" tiles, what's left (goals left, crates), primary "Back to Today/Quests", link "Visit the pasture".
4. **Today** [12, 18]: goal row states: normal, Resume ("Resume · step 2 of 3", amber ring on the check), done (checked, dimmed, strikethrough, tap = happy sheep only). Tapping a goal opens its session. After returning from a finished session the path animates one stop and the sheep celebrates; third goal = Day complete, evening star lit.
5. **Quests** [19, 24]: quest cards open the session (whole card or arrow). Card bar text: "2 steps" / "Step 2 of 3" with partial fill / "Done". Harvest crates count completed quests (2, 4, 5).

## Step types (engine in `lab-source/session-engine.js`)
- `cards`: read passages one card at a time, Next / Continue.
- `pick`: single choice; optional `ok` makes it a quiz (Check, then green/red feedback, a "why" box, sheep reacts; wrong answers never block).
- `multi`: pick exactly N chips.
- `hold`: hold-to-pray ring, 2.4s, resets if released early (sheep says keep holding), "Tap instead" fallback, Space/Enter works, sleepy sheep while holding. Must respect reduced motion (no ring animation, just a tap).
- `fill`: tap the missing words in order; wrong word shakes the blank.
- `confirm`: body text, primary ("I did it"), optional secondary that saves and exits ("Remind me later").
- `write`: a question and 1 to 3 fields (1 to 1,000 characters) for the player's own words, up to 3 `starters` as chips, and **Skip** (never shames). The text goes to the private journal (`journal_entries`), never into `ctx`; the draft survives the app closing. A `pick` with `sayWhy` offers one optional line.
Sheep moods by id: curious 12, thinking 11, sleepy 5 (hold), celebrate 3, proud 8, happy 1, excited 2, encouraging 13, determined 7, jump 10.

## Scripts to ship (see `lab-source/session-scripts.js`, copy is placeholder and editable)
Today: `read` (Psalm 23: listen, pick a line, hold), `pray` (who, ask, hold), `love` (act, do it, how it felt). Daily quests: `q0` Read Luke 2, `q1` lost-sheep question, `q2` Memorize a verse, `q3` Gratitude. Add the Circle quest (Pray for Rachel's exam) as a `pray` variant that posts to the Circle.

## Data and rules (decisions made, do not ask)
- **Content:** scripts are bundled JSON in the app (typed, validated at build time against a step-type schema), keyed by `session_id`. Goals and quests reference a `session_id`. Scripture text comes from the bundled KJV used by Study (no duplicate text; cards reference passages by book/chapter/verse where possible). A remote content table is a later step, design the loader so the source can be swapped.
- **Persistence:** reuse the Study/Today/Quests/Circle patterns (Supabase tables with RLS, offline cache). Tables: session progress (user, session_id, local date, step, ctx jsonb) and session completions (user, session_id, local date, unique). Write migrations and tests, never apply to any remote DB.
- **Completion is idempotent:** one completion per user, session and local day; seeds (+5 goal or quest) and streak credit go through the existing seed ledger and streak mechanism, keyed to that row. Double tap, retry, reopen, offline replay and two devices must never double pay.
- **Resume:** progress stored per session and day; discarded at local midnight; ctx (earlier choices like the friend's name) restored.
- **Cross-links:** completing `read` also completes today's Psalms plan day if the passage matches, and vice versa (finishing the plan day in Study completes `read`). Completing `pray` with a friend posts a prayer to the Circle (reuse the Circle "I prayed" mechanism); if the user has no Circle, show free-text "Someone I care about" instead of the friend list. Completing the third Today goal triggers Day complete and the evening star.
- **Quests:** each completion increments the Harvest count; crates still need a claim tap and keep existing reward logic.
- **Pasture:** the Done screen's sprout strip is real data (count of completions today); "Visit the pasture" routes to the Pasture tab. Do not build pasture changes from sessions in this task.
- **Accessibility:** all targets 44pt+, labels on every control, sheep speech is also exposed as text, hold-to-pray has the tap alternative, no information by color alone (quiz feedback also uses icon/text).
- **Analytics:** reuse the existing analytics layer: session_started, step_completed, session_left (with step), session_completed.

## Out of scope
Weekly and Season quest sessions, new content authoring tools, sound and haptics (hook points only: leave a no-op `feedback()` call on correct, wrong, hold complete and Done), remote content table.

## Done means
- Every session in `refs/` is reachable from Today or Quests and matches the screenshots at the same width.
- Resume works end to end: leave mid-way, see Resume on the row/card, reopen on the same step with choices kept, finish, row/card shows done. Survives app relaunch and offline.
- Completion is idempotent (unit and e2e tests for double tap, relaunch, offline replay, two sessions finishing at once).
- Day complete and the crate counts update correctly; Study/Today/plan cross-links work in both directions.
- Typecheck, lint, unit and e2e pass, with a new e2e covering: finish `read`, leave and resume `pray`, finish `love`, see Day complete, finish two quests and claim a crate. Screenshots of every state in the PR.
