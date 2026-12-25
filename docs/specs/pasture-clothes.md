# Clothes you own

Hats, glasses, neckwear and wool dye are bought at Tabitha's clothes shop in the pasture's town, or given. Name, face, cheeks,
lashes, backdrop and the wool color a sheep was made with are always free. Until migration `20261225140000_sheep_clothes.sql` is
on the server there is no shop, and everyone may wear everything, as before.

- **Owning.** `sheep_clothes` (user, kind, id, source) is written only by SQL functions. `profiles.sheep_look` is checked by a
  trigger each time it is written: something not owned is saved as none, a dye not owned as the first color.
- **Buying.** The farm queues `{t: 'wear', k: 'hat:beanie', c}`. `pasture_commit` prices it from `pasture_prices` (kind `wear`,
  generated from `packages/pasture/src/prices.js`), checks the chapter and the coins, and writes the row in the transaction that
  saves the farm. The table's keys make buying twice, or taking two gifts, impossible.
- **The gift.** One thing of chapter 1, once (`c: 0`, source `gift`). Barnaby mentions it once after the guided days; the sheep
  does in the closet while it waits.
- **On the phone.** `apps/mobile/src/lib/closet.ts` keeps a copy (`owns`). A purchase counts at once and is `due` until the server
  has heard of it; a look that wears something due is sent after the farm. A refused purchase comes off again, and it is said.

Tests: `supabase/tests/database/sheep_clothes.test.sql`, `lib/closet.test.ts`, `hooks/use-my-look.test.tsx`,
`components/pasture/shops/tailor.test.tsx`, `components/Closet.test.tsx`, `e2e/clothes.spec.ts`. On a simulator:
`biblemates://pasture?scene=shop-clothes`, `shop-clothes-gift` and `shop-clothes-night`.
