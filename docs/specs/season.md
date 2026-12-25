# The global season

One road, the same for everyone at the same time (Quests → Season). Until migration `20261225150000_seasons.sql` is on the
server, the tab keeps its old card and has no red dot.

- **A season is a row** in `seasons`: id, title, `starts` and `ends` (two moments, the same worldwide), `stops`, one reward per
  stop, and the levels of the shared goal, rising. The next one needs no app update unless its rewards need new art. Insert it
  before it starts, or run `select season_catch_up('<id>')` afterwards. Two seasons can never overlap.
- **Walking.** One stop for each calendar day with a finished goal or daily quest. Triggers on the tables that record those
  (`season_on_record`) add the day to `season_walks` and 1 to `season_totals` in the same transaction. The day must not be
  before the season's first evening, and it must be recorded before the end. It has nothing to do with streaks.
- **Collecting.** `season_collect(season, stop)` marks the stop in one conditional update and gives its reward: a gift for the
  farm (`pasture_gifts`, source `season`) or clothes (`sheep_clothes`, source `reward`). Repeating it gives nothing.
- **Without a tap.** `season_open()` pays each reached level of the shared goal once to whoever walked at least one stop, and
  after the end everything reached and not collected. It runs whenever the app asks, so a player gets these on their next visit.
- **Rewards**: `{"coins": n}`, `{"rich": n}`, `{"starlantern": 1}`, `{"manger": 1}`, `{"wear": "hat:star"}`. The farm hears of
  decorations in `pieces`, apart from `gifts`, so an app that does not know one leaves it waiting for a newer app.
- **On the phone**: `lib/season.ts` (last copy, rules for showing), `hooks/use-season.ts` (hears, collects),
  `components/quests/SeasonRoad.tsx`. `/quests?tab=season` opens it; the old `/season-event` leads there.

Tests: `supabase/tests/database/seasons.test.sql`, `supabase/tests/concurrency.sh`, `lib/season.test.ts`,
`__tests__/season.test.tsx`, `e2e/season.spec.ts`. On a simulator: `biblemates://pasture?scene=season-pieces`.
