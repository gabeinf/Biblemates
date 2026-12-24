import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import type { PastureEvent } from '@biblemates/pasture'
import { createPastureSync, SEND_EVENTS_MS, SEND_MS, type PastureIo } from './pasture-sync'

/** A server with the same promises as pasture_open / pasture_commit: one rev at a time, coins only by events. */
function server() {
  const db = {
    rev: 0,
    state: null as Record<string, unknown> | null,
    coins: 20,
    ev: [] as PastureEvent[],
  }
  const view = (ok: boolean) => ({
    ok,
    rev: db.rev,
    state: ok ? null : db.state,
    now: 1000,
    offset: 0,
    goals: 1,
  })
  return {
    db,
    open: async () => ({ ...view(false), ok: true }),
    commit: async (rev: number, state: object, ev: PastureEvent[]) => {
      if (rev !== db.rev) return view(false)
      const coins = ev.reduce(
        (n, e) => n + (e.t === 'sale' || e.t === 'order' ? e.c : -e.c),
        db.coins,
      )
      if ((state as { coins: number }).coins !== coins) throw new Error('bad coins')
      Object.assign(db, { rev: rev + 1, state, coins, ev: [...db.ev, ...ev] })
      return view(true)
    },
  }
}
const buy = (c: number): PastureEvent => ({ t: 'seed', d: 1, k: 'wheat', n: 1, c })
const save = (coins: number, ev: PastureEvent[] = [], x = 0) => ({
  state: JSON.stringify({ coins, x }),
  ev,
})

let disk: string | null
let ids: number
const device = (s: ReturnType<typeof server>, over: Partial<PastureIo> = {}) => {
  const replaced = jest.fn()
  const sync = createPastureSync(
    {
      open: s.open,
      commit: s.commit,
      isRefusal: (e) => (e as Error).message === 'bad coins',
      read: () => disk,
      write: (v) => (disk = v),
      now: () => 5000,
      id: () => `s${ids++}`,
      ...over,
    },
    replaced,
  )
  return { sync, replaced }
}

describe('pasture sync', () => {
  beforeEach(() => {
    disk = null
    ids = 0
    jest.useRealTimers()
  })

  it('hears the clock first, then saves the newest farm with every event once', async () => {
    const s = server()
    const { sync } = device(s)
    expect(sync.farm()).toBeNull()
    expect(await sync.refresh()).toBe(true)
    expect(sync.farm()).toEqual({
      state: null,
      clock: { now: 1000, offset: 0, goals: 1, at: 5000 },
    })
    sync.push(save(10, [buy(10)]))
    sync.push(save(0, [buy(10)], 2))
    await sync.flush()
    expect(s.db).toMatchObject({ rev: 1, coins: 0, state: { x: 2 } })
    expect(s.db.ev).toHaveLength(2)
    expect(sync.waiting()).toBe(false)
  })

  it('sends coins soon and quiet work later', async () => {
    jest.useFakeTimers()
    const s = server()
    const { sync } = device(s)
    await sync.refresh()
    sync.push(save(20))
    await jest.advanceTimersByTimeAsync(SEND_MS - 1)
    expect(s.db.rev).toBe(0)
    await jest.advanceTimersByTimeAsync(1)
    expect(s.db.rev).toBe(1)
    sync.push(save(10, [buy(10)]))
    await jest.advanceTimersByTimeAsync(SEND_EVENTS_MS)
    expect(s.db.rev).toBe(2)
    sync.stop()
  })

  it('keeps everything while offline, also across a relaunch', async () => {
    const s = server()
    const a = device(s)
    await a.sync.refresh()
    const off = device(s, {
      commit: async () => Promise.reject(new Error('Network request failed')),
    })
    off.sync.push(save(10, [buy(10)]))
    await expect(off.sync.flush()).rejects.toThrow('Network')
    const back = device(s)
    expect(back.sync.waiting()).toBe(true)
    expect(await back.sync.refresh()).toBe(false)
    expect(s.db).toMatchObject({ rev: 1, coins: 10 })
  })

  it('knows its own save when only the answer was lost, and never pays twice', async () => {
    const s = server()
    let drop = 2
    const { sync, replaced } = device(s, {
      commit: async (...a) => {
        if (drop === 2) {
          drop-- // the first never arrives
          throw new Error('timeout')
        }
        const r = await s.commit(...a)
        if (drop === 1) {
          drop-- // the second lands, its answer does not
          throw new Error('timeout')
        }
        return r
      },
    })
    await sync.refresh()
    sync.push(save(10, [buy(10)]))
    await expect(sync.flush()).rejects.toThrow('timeout')
    await expect(sync.flush()).rejects.toThrow('timeout')
    sync.push(save(5, [buy(5)]))
    await sync.flush()
    expect(replaced).not.toHaveBeenCalled()
    expect(s.db).toMatchObject({ rev: 2, coins: 5 })
    expect(s.db.ev.map((e) => e.c)).toEqual([10, 5])
  })

  it('takes the farm of the other phone when that one saved first', async () => {
    const s = server()
    const { sync, replaced } = device(s)
    await sync.refresh()
    await s.commit(0, { coins: 20, x: 'other' }, [])
    sync.push(save(20))
    await sync.flush()
    expect(replaced).toHaveBeenCalledTimes(1)
    expect(sync.farm()?.state).toMatchObject({ x: 'other' })
  })

  it('goes back to the server’s farm when a save is refused', async () => {
    const s = server()
    const { sync, replaced } = device(s)
    await sync.refresh()
    sync.push(save(9999))
    await sync.flush()
    expect(replaced).toHaveBeenCalledTimes(1)
    expect(sync.waiting()).toBe(false)
    expect(s.db.rev).toBe(0)
  })

  it('starts clean from a corrupt copy', () => {
    disk = '{"rev":'
    expect(device(server()).sync.farm()).toBeNull()
  })
})
