// Fakes pasture_open and pasture_commit at the network layer, with a server clock the test can move. Add after signIn().
// It keeps the promises the app relies on (one rev at a time, coins only by events); the full rules are in
// supabase/tests/database/pasture.test.sql.
import type { Page } from '@playwright/test'
import { SUPABASE, type ClothesBackend, type GiftsBackend } from './signed-in'
import type { StreakBackend } from './streak-backend'

type Ev = { t: string; c: number; k?: string; id?: string }
type Farm = Record<string, unknown> & { coins?: number }

export type PastureBackend = {
  rev: number
  state: Farm | null
  coins: number
  goals: number
  /** Epoch ms on the server; the home zone is UTC. */
  now: number
  events: Ev[]
  refused: string[]
  offline: boolean
  /** The gifts of signIn's backend; none on a server without them. */
  gifts?: GiftsBackend | null
  /** The shared streak of signIn's backend: a repair is paid here. */
  streak?: StreakBackend | null
  /** The clothes of signIn's backend; none on a server without the shop. */
  clothes?: ClothesBackend | null
}

export const at = (iso: string) => Date.parse(iso)

export async function fakePasture(
  page: Page,
  init: Partial<PastureBackend> = {},
): Promise<PastureBackend> {
  const db: PastureBackend = {
    rev: 0,
    state: null,
    coins: (init.state?.coins as number) ?? 20,
    goals: 0,
    now: at('2026-12-23T11:00:00Z'),
    events: [],
    refused: [],
    offline: false,
    ...init,
  }
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  /** Decorations are sent apart, like the SQL does. */
  const waiting = (plain: boolean) =>
    [...(db.gifts ?? [])]
      .filter(([, g]) => !g.claimed_at)
      .filter(([, g]) => plain !== ('starlantern' in g.contents || 'manger' in g.contents))
      .map(([id, g]) => ({ id, from: g.source, c: g.contents }))
  await page.route(`${SUPABASE}/rest/v1/rpc/pasture_*`, async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (db.offline) return route.abort('internetdisconnected')
    const view = (ok: boolean, state: Farm | null) => ({
      ok,
      rev: db.rev,
      state,
      tz: 'UTC',
      now: db.now,
      offset: 0,
      goals: db.goals,
      ...(db.gifts && {
        gifts: waiting(true),
        pieces: waiting(false),
      }),
      ...(db.clothes && {
        clothes: {
          have: db.clothes.map((c) => `${c.kind}:${c.id}`),
          free: !db.clothes.some((c) => c.source === 'gift'),
        },
      }),
    })
    if (req.url().includes('pasture_open'))
      return route.fulfill({ json: view(true, db.state), headers: cors })
    const a = req.postDataJSON() as { p_rev: number; p_state: Farm; p_events: Ev[] }
    if (a.p_rev !== db.rev) return route.fulfill({ json: view(false, db.state), headers: cors })
    const coins = a.p_events.reduce(
      (n, e) => n + (['sale', 'order', 'gift'].includes(e.t) ? e.c : -e.c),
      db.coins,
    )
    // each thing to wear once, one of them free
    const worn = a.p_events.filter((e) => e.t === 'wear')
    const canWear = () => {
      const have = (db.clothes ?? []).map((c) => `${c.kind}:${c.id}`).concat(worn.map((e) => e.k!)),
        gifts = (db.clothes ?? []).filter((c) => c.source === 'gift').length
      return (
        !worn.length ||
        (!!db.clothes &&
          new Set(have).size === have.length &&
          gifts + worn.filter((e) => !e.c).length < 2)
      )
    }
    // each gift once: a second try is refused, like the SQL
    const ids = a.p_events.filter((e) => e.t === 'gift').map((e) => e.id!)
    if (
      new Set(ids).size < ids.length ||
      ids.some((id) => db.gifts?.get(id)?.claimed_at !== null) ||
      !canWear()
    ) {
      db.refused.push('bad event')
      return route.fulfill({
        status: 400,
        json: { code: 'P0001', message: 'bad event' },
        headers: cors,
      })
    }
    if (a.p_state.coins !== coins) {
      db.refused.push('bad coins')
      return route.fulfill({
        status: 400,
        json: { code: 'P0001', message: 'bad coins' },
        headers: cors,
      })
    }
    for (const e of a.p_events.filter((x) => x.t === 'repair')) {
      if (db.streak?.data.repair?.day === e.id) db.streak!.mend()
      else {
        db.refused.push('already mended')
        return route.fulfill({
          status: 400,
          json: { code: 'P0001', message: 'already mended' },
          headers: cors,
        })
      }
    }
    if (db.streak) db.streak.data.coins = coins
    for (const id of ids) db.gifts!.get(id)!.claimed_at = new Date().toISOString()
    for (const e of worn) {
      const [kind, id] = e.k!.split(':')
      db.clothes!.push({ kind, id, source: e.c ? 'shop' : 'gift' })
    }
    Object.assign(db, {
      rev: db.rev + 1,
      state: a.p_state,
      coins,
      events: [...db.events, ...a.p_events],
    })
    return route.fulfill({ json: view(true, null), headers: cors })
  })
  return db
}

/** The farm day of a server time: days since 1970, turning at 6 AM. */
export const farmDay = (ms: number) => Math.floor((ms / 1000 - 6 * 3600) / 86400)

/** A farm past the guide with a ripe bed beside the house. The game fills in whatever is missing. */
export const grownFarm = (now: number, more: Farm = {}): Farm => ({
  intro: 1,
  barn: 1,
  wellok: 1,
  g: 99,
  ch: 2,
  day: 3,
  fd: farmDay(now),
  coins: 640,
  earned: 300,
  well: 8,
  water: 8,
  tut: 5,
  own: { axe: 1, pick: 1, hoe: 1, seed: 1, water: 1, build: 1 },
  mat: { wood: 60, stone: 40 },
  seeds: { wheat: 12, carrot: 5, mixed: 4 },
  bag: { wheat: 9 },
  seen: { barn: 1, smith: 1, bakery: 1, market: 1, carp: 1 },
  t: Object.fromEntries(
    ['wheat', 'carrot', 'radish'].flatMap((id, r) =>
      Array.from({ length: 6 }, (_, c) => [
        `${68 + c},${4 + r}`,
        { s: 1, w: 0, p: { id, g: 3, picks: 0 } },
      ]),
    ),
  ),
  ...more,
})
