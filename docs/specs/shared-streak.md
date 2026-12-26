# The shared streak

One streak for the whole circle, and the only one in the app. The rules live in SQL, in
`supabase/migrations/20261225160000_shared_streak.sql` (read its head comment first); the app only shows what `streak_open` says.

## A day
- Studied: a Today goal, a quest or a reading finished on the member's own date. Triggers write `studied_days`. Opening the app,
  the heart weather and a crate are not studying. A flame on the Circle tab is a study.
- Complete once everyone who counts is in, and then for good: it adds 1. Closed once that date is over for all of them: missed.
- Counts: in the circle before the day began, and not resting (nothing studied on the three days before).
- Nobody counts (a circle's first day, everyone resting): the first study completes the day, and it cannot be missed.
- A study that arrives late (finished offline) still completes a missed day until its window is over.

## A repair
- Until the end of the second day after the missed one, for a streak of 2 or more, by anyone in the circle: 300 farm coins
  (`repair` in `Farm` and `pasture_commit`) or a gifted repair (`repair_streak`). It keeps the number and adds nothing.
- Each missed day needs its own. Three in a row cannot be repaired. Meanwhile the number waits; days studied count once mended.
- Gifted repairs: at most 2 (`streak_people.repairs`). Give one with `{"repair": 1}` in a `pasture_gifts` row. Nothing does yet.

## Coming and going
- At most six in a circle, held by the server (`20261225170000_circle_limit.sql`). A larger one from before keeps everyone, and all of them
  are counted and named.
- A new circle starts with its founder's streak. Whoever joins has the circle's as it is. Whoever leaves keeps the number, and the
  circle goes on without them.
- The first day of the rule: `streak_begin()` starts every circle from the "Day N together" it saw, and players without a circle
  from their own streak. That day cannot be missed.

## In the app
- `hooks/use-moments.ts` is the one queue for full-screen moments. Anything new that wants the whole screen goes through it. A
  sheet holds it back with `useHold`. `/together` shows one moment; shown is seen, on the device and (with the next `streak_open`)
  on the server.
- Before the migration (`streak_open` is missing) everything is as it was: the personal streak, the check-in screen, the fire that
  lights on opening the app. Only the streak freeze is gone.

## Reminders
`daily-reminder` reads `streak_reminder`: at 20:00 to whoever the day waits for, at 9:00 once after a missed day that can be repaired.
Redeploy it after the migration.

## Who is shown, and what the words say

One pure function decides it for every screen: `circleNow` in `apps/mobile/src/lib/circle-people.ts`. It takes the server's people (`in`, `counts`, `rest`) and gives the seats, "x of y", and whether somebody is alone. No screen counts members itself.

- **Alone** means nobody else counts today: no circle, a circle of one, or friends who all rest or joined today. Resting friends stay on the screen, asleep. The words then never say "everyone", "together" or "your circle", there is no "x of y", and no "Day N together" pill.
- **Never** who missed a day. A resting friend is "resting".
- A circle of one gets "Invite a friend". A full circle gets no invite.
- Old circles with more than six: everyone is in the row and in the counts, six sit at the fire, and "+2" stands for the others.
- Seats, rows and flames have one layout per size, in the same file.
- A push says the same: `supabase/functions/_shared/words.ts`, held to the app by a test.

What holds it in place: `lib/circle-people.test.ts` (every size and state), `lib/shared-streak.test.ts` (the streak's words), `e2e/circle-sizes.spec.ts` (positions at three phone sizes).

A number that is not known yet is empty room, and a dash once asking has failed. Words around it wait until it is there. `e2e/silent-server.spec.ts` looks for such gaps on every screen.
