# Rewards are gifts for the pasture

Every reward in the app is a packet for the farm. There is no separate seed balance. Until migration
`20261225130000_pasture_gifts.sql` is on the server, the app shows and pays the old seeds, exactly as before.

## What gives what (simulated on the real rules: do not raise it)

| What                                                        | Gift                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| Each Today goal, each daily quest                           | 1 mixed seed                                              |
| First chapter finished that day (a study day counts as one) | 1 mixed seed                                              |
| First reflection shared on a study day                      | 1 mixed seed                                              |
| The first lesson, at sign-up                                | 1 mixed seed                                              |
| Harvest crate at 2 / 4 / 5 quests                           | 1 mixed / 2 mixed / 1 good packet                         |
| Each weekly quest                                           | 5 of a rich packet; the three differ                      |
| All three weekly quests                                     | 1 tree sapling; after 6 saplings, 5 more of a rich packet |
| The old balance, once                                       | 1 mixed seed for every 10 old seeds, at most 20           |

"Good" is from the middle of the season's unlocked crops by price, "rich" from the top. Both still ripen this season; when
nothing can, they are from the next one, and the message says so.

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
- `seed_ledger`, `redeem` and `/seeds`' old page stay for servers and apps from before this change.

## Tests

`supabase/tests/database/pasture_gifts.test.sql` and `supabase/tests/concurrency.sh` (run `scripts/db-test.sh`),
`lib/pasture-gifts.test.ts`, `lib/pasture-sync.test.ts`, `lib/rewards.test.ts`, `__tests__/gifts.test.tsx`, `e2e/gifts.spec.ts`.
On a simulator: `biblemates://pasture?scene=gifts` and `?scene=shop-market`.
