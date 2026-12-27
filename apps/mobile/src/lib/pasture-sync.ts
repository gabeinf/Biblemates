/**
 * Keeps one farm in step with the server. The game saves often; this holds the newest save on the device at once, and sends
 * it a moment later, one request at a time. Coins are only ever moved by the events, so they are never dropped or sent twice.
 * No React and no native modules here: `io` brings the network, the storage and the clock.
 */
import type { Clothes, Gift, PastureEvent, PastureSave } from '@biblemates/pasture'
import type { PastureServer } from '../services/pasture'

type State = Record<string, unknown> & { sid?: string }
type Saved = {
  rev: number
  state: State | null
  /** Coin events the server has not confirmed. */
  ev: PastureEvent[]
  dirty: boolean
  /** Saves whose answer never came: any of them may have landed. n = how many events each carried. */
  lost?: { sid: string; n: number }[]
  clock: {
    now: number
    offset: number
    goals: number
    at: number
    /** As the server last said. `farm()` leaves out what this phone has collected since. */
    gifts?: Gift[]
    clothes?: Clothes
  }
}
export type PastureIo = {
  open: () => Promise<PastureServer>
  commit: (rev: number, state: object, ev: PastureEvent[]) => Promise<PastureServer>
  isRefusal: (e: unknown) => boolean
  read: () => string | null
  write: (v: string) => void
  now: () => number
  id: () => string
}
export type PastureClockAt = Saved['clock']

/** Coins should be safe quickly; tilling and watering can wait for a few more. */
export const SEND_EVENTS_MS = 700
export const SEND_MS = 5_000

/** `onClothes`: what the player owns may have changed, here or on the server. */
export function createPastureSync(
  io: PastureIo,
  onReplaced: () => void,
  onClothes: (c: Clothes | null) => void = () => undefined,
) {
  let s: Saved | null = parse(io.read())
  let sending: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  const keep = () => {
    if (s) io.write(JSON.stringify(s))
  }
  const hear = (r: PastureServer) => {
    if (!s) return
    const { now, offset, goals, gifts, clothes } = r
    s.clock = { now, offset, goals, gifts, clothes, at: io.now() }
    onClothes(clock(s).clothes ?? null)
  }
  /** The server's farm wins: the game starts again from it. */
  const adopt = (r: PastureServer) => {
    s = {
      rev: r.rev,
      state: r.state,
      ev: [],
      dirty: false,
      clock: { now: 0, offset: 0, goals: 0, at: 0 },
    }
    hear(r)
    keep()
  }

  async function send(): Promise<void> {
    while (s?.dirty && s.state && !stopped) {
      const cur: Saved = s
      const sid = io.id()
      const state = { ...cur.state, sid }
      const ev = cur.ev
      cur.dirty = false
      try {
        const r = await io.commit(cur.rev, state, ev)
        if (stopped) return
        // Not ours to save, unless it is this very save and only its answer was lost.
        const lost = r.ok ? undefined : cur.lost?.find((l) => l.sid === r.state?.sid)
        if (!r.ok && !lost) {
          adopt(r)
          onReplaced()
          return
        }
        // A lost save took its own events with it; what came after still has to go.
        cur.ev = cur.ev.slice(lost ? lost.n : ev.length)
        if (lost) cur.dirty = true
        cur.rev = r.rev
        cur.lost = undefined
        hear(r)
        keep()
      } catch (e) {
        if (stopped) return
        cur.dirty = true
        if (io.isRefusal(e)) {
          const r = await io.open()
          if (stopped) return
          adopt(r)
          onReplaced()
          return
        }
        // Offline or a server blip. The save may have landed: remember it so the next answer can tell.
        cur.lost = [...(cur.lost ?? []), { sid, n: ev.length }].slice(-20)
        keep()
        throw e
      }
    }
  }

  /** Sends what is waiting. Rejects while the server cannot be reached; everything stays queued. */
  function flush(): Promise<void> {
    clearTimeout(timer)
    timer = undefined
    sending ??= send().finally(() => {
      sending = null
    })
    return sending
  }

  /** The last answer, less the gifts and plus the clothes whose events are still on their way. */
  const clock = ({ clock: c, ev }: Saved): PastureClockAt => {
    const taken = new Set(ev.filter((e) => e.t === 'gift').map((e) => e.id))
    const worn = ev.filter((e) => e.t === 'wear'),
      due = worn.map((e) => e.k!)
    return {
      ...c,
      gifts: c.gifts?.filter((g) => !taken.has(g.id)),
      clothes: c.clothes && {
        have: [...new Set([...c.clothes.have, ...due])],
        free: c.clothes.free && !worn.some((e) => !e.c),
        due,
      },
    }
  }

  /** Sends what is waiting, then hears the clock and picks up a farm that moved on elsewhere. True if the farm was replaced. */
  async function refresh(): Promise<boolean> {
    if (s?.dirty) await flush()
    const r = await io.open()
    if (stopped) return false
    if (s && r.rev < s.rev) return false // asked before our own save landed: it knows less than we do
    if (s && !s.dirty && s.rev === r.rev) {
      hear(r)
      keep()
      return false
    }
    if (s?.dirty) return false // the player kept playing; the next answer sorts it out
    adopt(r)
    return true
  }

  return {
    /** The farm on this device, or null before the first visit. */
    farm: () => (s ? { state: s.state, clock: clock(s) } : null),
    waiting: () => !!s?.dirty,
    push({ state, ev }: PastureSave) {
      if (!s || stopped) return
      s.state = JSON.parse(state) as State
      s.ev = [...s.ev, ...ev]
      s.dirty = true
      keep()
      if (ev.some((e) => e.t === 'wear')) onClothes(clock(s).clothes ?? null)
      const soon = ev.length > 0
      if (soon) {
        clearTimeout(timer)
        timer = undefined
      }
      timer ??= setTimeout(() => flush().catch(() => undefined), soon ? SEND_EVENTS_MS : SEND_MS)
    },
    /** The same farm with a note in it that only this phone needs for now: it goes up with the next save. */
    keep(state: string) {
      if (!s || stopped) return
      s.state = JSON.parse(state) as State
      keep()
    },
    flush,
    refresh,
    /**
     * Buys one thing from outside the pasture, with the newest farm. All or nothing: it is the player's once the server has said
     * so, and until then nothing changes here, so a failure needs no undoing. Rejects with the server's reason.
     * `handOver`: the open farm pushes what was played while the purchase was on its way.
     */
    async buy(
      change: (farm: { state: State | null; clock: PastureClockAt }) => PastureSave,
      handOver: () => void = () => undefined,
    ): Promise<void> {
      if (sending) await sending.catch(() => undefined) // a save on its way: the refresh reports what is wrong, if anything
      if (await refresh()) onReplaced()
      if (!s || s.dirty || sending || stopped) throw new Error('farm in use')
      const cur = s
      const pay = async () => {
        const save = change({ state: cur.state, clock: clock(cur) })
        const state = { ...(JSON.parse(save.state) as State), sid: io.id() }
        // shortcut: if this answer is lost, play made in the open pasture in those seconds gives way to the server's farm; keep the
        // purchase in `lost` with its change if that ever shows
        const r = await io.commit(cur.rev, state, save.ev)
        if (stopped) return
        handOver()
        if (r.ok && cur.dirty) {
          // played meanwhile: the purchase goes on top of it, its event is the server's already
          try {
            cur.state = JSON.parse(change({ state: cur.state, clock: clock(cur) }).state) as State
            cur.rev = r.rev
            hear(r)
            keep()
          } catch {
            adopt({ ...r, state }) // the coins went twice: the purchase is the server's, so it stands
          }
        } else adopt(r.ok ? { ...r, state } : r)
        onReplaced()
        if (!r.ok) throw new Error('farm in use') // another phone saved in between
      }
      // saves wait for it, like for any other
      sending = pay().finally(() => {
        sending = null
        if (s?.dirty && !stopped) flush().catch(() => undefined)
      })
      return sending
    },
    stop() {
      stopped = true
      clearTimeout(timer)
    },
  }
}

function parse(raw: string | null): Saved | null {
  try {
    const j = raw ? (JSON.parse(raw) as Saved) : null
    return j && typeof j.rev === 'number' && Array.isArray(j.ev) && j.clock ? j : null
  } catch {
    return null // a corrupt copy: the server has the farm
  }
}
