import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import type { Clothes, Gift, PastureEvent } from '@biblemates/pasture'
import { createPastureSync, SEND_EVENTS_MS, SEND_MS, type PastureIo } from './pasture-sync'

/** A server with the same promises as pasture_open / pasture_commit: one rev at a time, coins only by events. */
function server() {
  const db = {
    rev: 0,
    state: null as Record<string, unknown> | null,
    coins: 20,
    ev: [] as PastureEvent[],
    gifts: undefined as Gift[] | undefined,
    clothes: undefined as Clothes | undefined,
  }
  const view = (ok: boolean) => ({
    ok,
    rev: db.rev,
    state: ok ? null : db.state,
    now: 1000,
    offset: 0,
    goals: 1,
    gifts: db.gifts,
    clothes: db.clothes,
  })
  return {
    db,
    open: async () => ({ ...view(false), ok: true }),
    commit: async (rev: number, state: object, ev: PastureEvent[]) => {
      if (rev !== db.rev) return view(false)
      const coins = ev.reduce(
        (n, e) => n + (e.t === 'sale' || e.t === 'order' || e.t === 'gift' ? e.c : -e.c),
        db.coins,
      )
      const ids = ev.filter((e) => e.t === 'gift').map((e) => e.id)
      if (ids.some((id) => !db.gifts?.some((g) => g.id === id))) throw new Error('bad coins')
      const worn = ev.filter((e) => e.t === 'wear')
      if (worn.some((e) => !db.clothes || db.clothes.have.includes(e.k!)))
        throw new Error('bad coins')
      if ((state as { coins: number }).coins !== coins) throw new Error('bad coins')
      Object.assign(db, { rev: rev + 1, state, coins, ev: [...db.ev, ...ev] })
      if (db.gifts) db.gifts = db.gifts.filter((g) => !ids.includes(g.id))
      if (db.clothes)
        db.clothes = {
          have: [...db.clothes.have, ...worn.map((e) => e.k!)],
          free: db.clothes.free && worn.every((e) => e.c > 0),
        }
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
  const clothes = jest.fn<(c: Clothes | null) => void>()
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
    clothes,
  )
  return { sync, replaced, clothes }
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

  describe('gifts', () => {
    const G: Gift[] = [
      { id: 'a', from: 'goal', c: { mixed: 1 } },
      { id: 'b', from: 'quest', c: { mixed: 2 } },
    ]
    const take = (id: string): PastureEvent => ({ t: 'gift', d: 1, id, c: 0 })
    const waiting = (d: ReturnType<typeof device>) => d.sync.farm()?.clock.gifts?.map((g) => g.id)

    it('a collected one stops waiting at once, and is claimed once', async () => {
      const s = server()
      s.db.gifts = G
      const d = device(s)
      await d.sync.refresh()
      expect(waiting(d)).toEqual(['a', 'b'])
      d.sync.push(save(20, [take('a')]))
      expect(waiting(d)).toEqual(['b'])
      await d.sync.flush()
      expect(waiting(d)).toEqual(['b'])
      expect(s.db.ev).toEqual([take('a')])
    })

    it('stays collected offline and across a relaunch', async () => {
      const s = server()
      s.db.gifts = G
      await device(s).sync.refresh()
      const off = device(s, {
        open: async () => Promise.reject(new Error('Network request failed')),
        commit: async () => Promise.reject(new Error('Network request failed')),
      })
      off.sync.push(save(20, [take('a')]))
      await expect(off.sync.refresh()).rejects.toThrow('Network')
      const back = device(s)
      expect(waiting(back)).toEqual(['b'])
      await back.sync.refresh()
      expect(waiting(back)).toEqual(['b'])
      expect(s.db.ev).toEqual([take('a')])
    })

    it('is not paid twice when the answer to its save was lost', async () => {
      const s = server()
      s.db.gifts = G
      let drop = true
      const d = device(s, {
        commit: async (...a) => {
          const r = await s.commit(...a)
          if (!drop) return r
          drop = false
          throw new Error('timeout')
        },
      })
      await d.sync.refresh()
      d.sync.push(save(20, [take('a')]))
      await expect(d.sync.flush()).rejects.toThrow('timeout')
      expect(waiting(d)).toEqual(['b']) // unsure, so not offered again
      d.sync.push(save(20, [take('b')]))
      await d.sync.flush()
      expect(d.replaced).not.toHaveBeenCalled()
      expect(s.db.ev).toEqual([take('a'), take('b')])
      expect(waiting(d)).toEqual([])
    })

    it('goes to the phone that saved first; the other takes that farm', async () => {
      const s = server()
      s.db.gifts = G
      const mine = device(s)
      await mine.sync.refresh()
      await s.commit(0, { coins: 20, x: 'other' }, [take('a')])
      mine.sync.push(save(20, [take('a'), take('b')]))
      await mine.sync.flush()
      expect(mine.replaced).toHaveBeenCalledTimes(1)
      expect(mine.sync.farm()?.state).toMatchObject({ x: 'other' })
      expect(waiting(mine)).toEqual(['b']) // not lost: it waits again
      expect(s.db.ev).toEqual([take('a')])
    })

    it('ignores an answer that is older than our own save', async () => {
      const s = server()
      s.db.gifts = G
      let hold: (() => void) | undefined
      const d = device(s, {
        open: async () => {
          const r = await s.open()
          if (s.db.rev === 0 && d.sync.farm()) await new Promise<void>((ok) => (hold = ok))
          return r
        },
      })
      await d.sync.refresh()
      const slow = d.sync.refresh()
      await new Promise((ok) => setTimeout(ok))
      d.sync.push(save(20, [take('a')], 1))
      await d.sync.flush()
      hold!()
      expect(await slow).toBe(false)
      expect(waiting(d)).toEqual(['b'])
      expect(d.sync.farm()?.state).toMatchObject({ x: 1 })
    })
  })

  describe('clothes', () => {
    const wear = (k: string, c = 0): PastureEvent => ({ t: 'wear', d: 1, k, c })
    const now = (d: ReturnType<typeof device>) => d.clothes.mock.lastCall![0]
    const shop = () => {
      const s = server()
      s.db.clothes = { have: ['wool:cream'], free: true }
      return s
    }

    it('are unknown on a server that sells none', async () => {
      const d = device(server())
      await d.sync.refresh()
      expect(now(d)).toBeNull()
      expect(d.sync.farm()?.clock.clothes).toBeUndefined()
    })

    it('are owned at once, and due until the server has heard', async () => {
      const s = shop()
      const d = device(s)
      await d.sync.refresh()
      expect(now(d)).toEqual({ have: ['wool:cream'], free: true, due: [] })
      d.sync.push(save(20, [wear('hat:beanie')]))
      expect(now(d)).toEqual({
        have: ['wool:cream', 'hat:beanie'],
        free: false,
        due: ['hat:beanie'],
      })
      await d.sync.flush()
      expect(now(d)).toEqual({ have: ['wool:cream', 'hat:beanie'], free: false, due: [] })
      expect(s.db.ev).toEqual([wear('hat:beanie')])
    })

    it('bought offline are kept across a relaunch, and paid once', async () => {
      const s = shop()
      await device(s).sync.refresh()
      const down = async () => Promise.reject(new Error('Network request failed'))
      const off = device(s, { open: down, commit: down })
      off.sync.push(save(10, [wear('neck:bow', 10)]))
      await expect(off.sync.refresh()).rejects.toThrow('Network')
      const back = device(s)
      expect(back.sync.farm()?.clock.clothes).toMatchObject({
        have: ['wool:cream', 'neck:bow'],
        free: true,
        due: ['neck:bow'],
      })
      await back.sync.refresh()
      expect(now(back)!.due).toEqual([])
      expect(s.db).toMatchObject({ coins: 10, ev: [wear('neck:bow', 10)] })
    })

    it('are not bought twice when the answer was lost', async () => {
      const s = shop()
      let drop = true
      const d = device(s, {
        commit: async (...a) => {
          const r = await s.commit(...a)
          if (!drop) return r
          drop = false
          throw new Error('timeout')
        },
      })
      await d.sync.refresh()
      d.sync.push(save(20, [wear('hat:beanie')]))
      await expect(d.sync.flush()).rejects.toThrow('timeout')
      expect(now(d)!.due).toEqual(['hat:beanie'])
      await d.sync.flush()
      expect(d.replaced).not.toHaveBeenCalled()
      expect(now(d)).toEqual({ have: ['wool:cream', 'hat:beanie'], free: false, due: [] })
      expect(s.db.ev).toHaveLength(1)
    })

    it('go back to the shop when the other phone saved first', async () => {
      const s = shop()
      const d = device(s)
      await d.sync.refresh()
      await s.commit(0, { coins: 20 }, [wear('hat:beanie')])
      d.sync.push(save(20, [wear('neck:bow')]))
      await d.sync.flush()
      expect(d.replaced).toHaveBeenCalledTimes(1)
      expect(now(d)).toEqual({ have: ['wool:cream', 'hat:beanie'], free: false, due: [] })
    })
  })

  describe('a purchase from outside the pasture', () => {
    const repair: PastureEvent = { t: 'repair', d: 1, id: '2026-12-24', c: 15 }
    const pay = ({ state }: { state: object | null }) => ({
      state: JSON.stringify({ ...state, coins: 5 }),
      ev: [repair],
    })

    it('sends what is waiting first, then pays, and the open farm starts again from it', async () => {
      const s = server()
      const { sync, replaced } = device(s)
      await sync.refresh()
      sync.push(save(20, [], 7))
      await sync.buy(pay)
      expect(s.db).toMatchObject({ rev: 2, coins: 5, state: { x: 7, coins: 5 }, ev: [repair] })
      expect(sync.farm()?.state).toMatchObject({ x: 7, coins: 5 })
      expect(sync.waiting()).toBe(false)
      expect(replaced).toHaveBeenCalledTimes(1)
    })

    it('keeps what was played while it was on its way, and pays once', async () => {
      const s = server()
      let play: () => void = () => undefined
      const { sync } = device(s, {
        commit: async (...a) => {
          const r = await s.commit(...a)
          play()
          play = () => undefined
          return r
        },
      })
      await sync.refresh()
      play = () => sync.push(save(10, [buy(10)], 9)) // a seed, bought in the open pasture
      await sync.buy(({ state }) => ({
        state: JSON.stringify({ ...state, coins: ((state?.coins as number) ?? 20) - 5 }),
        ev: [{ ...repair, c: 5 }],
      }))
      await sync.flush()
      expect(s.db).toMatchObject({ rev: 2, coins: 5, state: { x: 9, coins: 5 } })
      expect(s.db.ev.map((e) => e.t)).toEqual(['repair', 'seed'])
      expect(sync.waiting()).toBe(false)
    })

    it('stands when the coins were spent a second time meanwhile', async () => {
      const s = server()
      let play: () => void = () => undefined
      const { sync } = device(s, {
        commit: async (...a) => {
          const r = await s.commit(...a)
          play()
          play = () => undefined
          return r
        },
      })
      await sync.refresh()
      play = () => sync.push(save(10, [buy(10)]))
      await sync.buy((f) => {
        const coins = ((f.state?.coins as number) ?? 20) - 15
        if (coins < 0) throw new Error('bad coins')
        return { state: JSON.stringify({ ...f.state, coins }), ev: [repair] }
      })
      expect(s.db).toMatchObject({ rev: 1, coins: 5, ev: [repair] })
      expect(sync.farm()?.state).toMatchObject({ coins: 5 })
      expect(sync.waiting()).toBe(false)
    })

    it('waits for a save that is on its way', async () => {
      const s = server()
      let hold: (() => void) | undefined
      const { sync } = device(s, {
        commit: async (...a) => {
          if (s.db.rev === 0) await new Promise<void>((ok) => (hold = ok))
          return s.commit(...a)
        },
      })
      await sync.refresh()
      sync.push(save(20, [], 3))
      const saving = sync.flush()
      const paying = sync.buy(pay)
      hold!()
      await Promise.all([saving, paying])
      expect(s.db).toMatchObject({ rev: 2, coins: 5, state: { x: 3 }, ev: [repair] })
    })

    it('works before the farm was ever opened here', async () => {
      const s = server()
      await device(s).sync.buy(pay)
      expect(s.db).toMatchObject({ coins: 5, ev: [repair] })
    })

    it.each(['already mended', 'timeout'])('changes nothing here when it fails: %s', async (why) => {
      const s = server()
      const { sync } = device(s, {
        commit: async () => {
          throw new Error(why)
        },
      })
      await sync.refresh()
      await expect(sync.buy(pay)).rejects.toThrow(why)
      expect(sync.waiting()).toBe(false)
      expect(sync.farm()?.state).toBeNull()
    })

    it('that was taken although its answer was lost is not lost, and the farm knows', async () => {
      const s = server()
      const { sync } = device(s, {
        commit: async (...a) => {
          await s.commit(...a)
          throw new Error('timeout')
        },
      })
      await sync.refresh()
      await expect(sync.buy(pay)).rejects.toThrow('timeout')
      await sync.refresh()
      expect(sync.farm()?.state).toMatchObject({ coins: 5 })
    })
  })

  it('starts clean from a corrupt copy', () => {
    disk = '{"rev":'
    expect(device(server()).sync.farm()).toBeNull()
  })
})
