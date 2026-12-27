# Rewards are gifts for the pasture

Every reward in the app is a packet for the farm. There is no separate seed balance. Until the server has said that it gives
gifts (migrations `20261225130000_pasture_gifts.sql` and `20261227120000_reward_amounts.sql`) the app shows no reward at all: no
number, no packet. There is no page of gifts either: they land in the bag at the pasture, and `/seeds` leads there.

## What gives what

| What                                                      | Gift                                            |
| --------------------------------------------------------- | ----------------------------------------------- |
| Each Today goal, each daily quest                         | 1 mixed seed                                    |
| Each harvest crate                                        | 1 mixed seed                                    |
| "Read the Word 5 days"                                    | 1 rich packet: one of the chapter's best crops  |
| Each other weekly quest                                   | 5 mixed seeds                                   |
| Time in the reader, per local day                         | 1 mixed seed at 3, 15, 45, 75, 105, 135 minutes |
| First reflection shared on a study day, the first lesson  | 1 mixed seed                                    |
| The old balance, once                                     | 1 mixed seed for every 10 old seeds, at most 20 |

A chapter, a study day and all three weekly quests give nothing by themselves. Good packets, rich packets of five and saplings
given before stay. "Good" is from the middle of the season's unlocked crops by price, "rich" from the top. Both still ripen this
season; when nothing can, they are from the next one, and the message says so.

**Money.** Three players through the real `Farm` for 270 days, day on which each owns all 13 clothes (before → with these
amounts): every day with everything 58 → 65 to 67; six days of seven 97 to 99 → 107; three days of seven has 12 at day 199 and is
still saving for the crown at day 270, as before.

## Reading minutes

`lib/reading-minutes.ts` and `hooks/use-reading-minutes.ts` tick every 30 seconds while `/reader` is in front, until 2 minutes
after the last touch or turned page (`readerMoved`). Ticks are kept on the device by local day until `reading_tick` has them.
When it gave something, Woolly brings the packet in the reader (`components/study/ReadingGift.tsx`).
The server stores the moments (`reading_days.spans`), not a sum, so no moment counts twice: not from two phones, not from a
repeat, not for two days. What is older than 40 seconds came from a phone without a connection: at most 60 minutes a day.

## How it stays paid once

1. **Given once.** `give_gift` inserts into `pasture_gifts`; the key is (player, ref), for example `goal:2026-12-25:love`. The
   function that records the goal calls it in the same transaction. What `seed_ledger` already paid is not given again.
2. **Collected once.** The farm adds the packets and queues `{t: 'gift', id, c}`. `pasture_commit` marks the gift claimed in the
   transaction that saves the farm, and refuses an id that is wrong, someone else's or already claimed, and any other amount
   of coins. Coins in a gift never count toward a chapter.
3. **Two phones, no connection, a lost answer.** `pasture_commit` takes one save per revision. A phone that comes second gets the
   other's farm, and the gifts nobody claimed wait again. A gift whose event is still queued on this phone is not offered twice.
4. **Weekly quests** are counted by `claim_weekly_quests` from what the server recorded, for this week and the last one. It takes
   no arguments. A week begins on Sunday at 6 PM in the player's time zone.

As for all of the pasture: which seeds are in the bag is the phone's word, the coins are the server's.

## In the code

- `packages/pasture/src/engine/gifts.ts`: which crop is in a packet, and the words for it. `Farm.gift`.
- `apps/mobile/src/lib/rewards.ts`: what each thing gives, for every screen (`useRewards`). `hooks/use-rewards.ts` hears it.
- `apps/mobile/src/components/pasture/hud/Gifts.tsx`: gifts land one kind at a time when nothing else has the screen and the
  guided first days are over.
- The streak freeze is gone: `docs/specs/shared-streak.md`. A gift may carry a streak `repair`, which is held without collecting.
- `seed_ledger` and `redeem` stay for apps from before this change. The app itself no longer reads them.

## Tests

`supabase/tests/database/reward_amounts.test.sql` (each source from earning to the farm, and reading time), `pasture_gifts.test.sql` and `supabase/tests/concurrency.sh` (run `scripts/db-test.sh`),
`lib/pasture-gifts.test.ts`, `lib/pasture-sync.test.ts`, `lib/rewards.test.ts`, `lib/reading-minutes.test.ts`, `hooks/use-reading-minutes.test.tsx`, `__tests__/gifts.test.tsx`, `e2e/gifts.spec.ts`.
On a simulator: `biblemates://pasture?scene=gifts` and `?scene=shop-market`.
