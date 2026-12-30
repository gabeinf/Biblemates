import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { onlineManager } from '@tanstack/react-query'
import { Farm, type State } from '@biblemates/pasture'
import { noteClothes, withFirst } from '../lib/closet'
import {
  farmDay,
  farmNow,
  flush,
  leave,
  openFarm,
  setClock,
  tick,
} from '../components/pasture/store'
import { readFarm, writeFarm } from '../lib/pasture-storage'
import { createPastureSync } from '../lib/pasture-sync'
import { noteFarm, useRewardState } from '../lib/rewards'
import {
  commitPasture,
  isPastureRefusal,
  openPasture,
  type PastureServer,
} from '../services/pasture'
import { useTodayState } from './use-today-state'

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
const heard = (r: PastureServer) => (r.clothes ? { ...r, clothes: withFirst(r.clothes) } : r)
const io = (userId: string) => ({
  open: () => openPasture(zone()).then(heard),
  commit: (...a: Parameters<typeof commitPasture>) => commitPasture(...a).then(heard),
  isRefusal: isPastureRefusal,
  read: () => readFarm(userId),
  write: (v: string) => writeFarm(userId, v),
  now: Date.now,
  id: () => Math.random().toString(36).slice(2, 12),
})

/** Puts the farm on this device before the first visit. Never over a copy that is there: that one may hold unsent play. */
export async function warmFarm(userId: string) {
  if (readFarm(userId)) return
  const write = (v: string) => {
    if (!readFarm(userId)) writeFarm(userId, v)
  }
  await createPastureSync({ ...io(userId), write }, () => undefined).refresh()
}

/** The farm of the open Pasture tab, if there is one: a purchase from elsewhere must go through the same copy. */
let live: { userId: string; sync: ReturnType<typeof createPastureSync> } | null = null

/**
 * Pays for a repair of the streak's missed `day` with farm coins, from anywhere in the app. Needs a connection. Rejects with
 * 'bad coins' when there are too few, 'already mended' or 'too late'; then nothing was paid.
 */
export async function payRepair(userId: string, day: string) {
  const mine = live?.userId === userId ? live.sync : null
  if (mine) flush()
  const sync = mine ?? createPastureSync(io(userId), () => undefined, noteClothes)
  await sync.buy(
    ({ state }) => {
      const farm = new Farm(farmDay(), state as Partial<State> | null)
      if (!farm.repair(day).ok) throw new Error('bad coins')
      return { state: JSON.stringify(farm.st), ev: farm.events }
    },
    mine ? flush : undefined,
  )
}

/**
 * Keeps the store's farm in step with the server: what the game starts from, the clock it runs on, and where its saves go.
 * Opens on focus, on returning to the app, on reconnecting and after a Today goal. Works offline from the device copy; the
 * server checks days and coins when it is back. One player per mount: give the caller a key of the user id.
 */
export function usePasture(userId: string, focused: boolean) {
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const sync = useRef<ReturnType<typeof createPastureSync> | null>(null)
  const started = useRef(false)
  const heard = useRef(false)

  const start = useCallback(() => {
    const mine = sync.current,
      f = mine?.farm()
    if (!mine || !f?.clock.now) return
    const again = started.current
    started.current = true
    openFarm({
      state: f.state as Partial<State> | null,
      clock: f.clock,
      save: mine.push,
      keep: mine.keep,
      again,
    })
    setReady(true)
  }, [])

  const refresh = useCallback(async () => {
    const mine = sync.current
    if (!mine) return
    try {
      if (started.current) flush()
      const replaced = await mine.refresh()
      if (sync.current !== mine) return
      heard.current = true
      setFailed(false)
      const f = mine.farm()
      if (replaced || !started.current) start()
      else if (f) setClock(f.clock)
    } catch {
      // offline, or the server is not reachable: play on from the device copy, and settle a dawn that has passed
      if (sync.current !== mine) return
      setFailed(true)
      if (started.current) tick()
    }
  }, [start])

  useLayoutEffect(() => {
    const mine = createPastureSync(
      io(userId),
      () => sync.current === mine && started.current && start(),
      noteClothes,
    )
    sync.current = mine
    live = { userId, sync: mine }
    return () => {
      if (live?.sync === mine) live = null
      if (started.current) flush()
      started.current = false
      sync.current = null
      mine.flush().catch(() => undefined)
      mine.stop()
    }
  }, [userId, start])

  // The farm as this device last had it is there in the first frame. The server is heard right after: a farm that moved on
  // elsewhere then takes its place.
  useLayoutEffect(() => {
    if (focused && !started.current) start()
  }, [focused, start])

  useEffect(() => {
    if (!focused) return
    heard.current = false
    const send = () => {
      if (started.current) {
        flush()
        // the phone's copy alone may be older than what the other tabs show
        if (heard.current || sync.current?.waiting()) noteFarm(farmNow())
        leave()
      }
      sync.current?.flush().catch(() => undefined)
    }
    const first = setTimeout(
      () =>
        void refresh().then(() => {
          if (!started.current) start()
        }),
    )
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active') void refresh()
      else send()
    })
    const net = onlineManager.subscribe((online) => online && void refresh())
    return () => {
      clearTimeout(first)
      app.remove()
      net()
      send()
      setFailed(false) // the next visit asks again before it gives up
    }
  }, [focused, refresh, start])

  // A goal finished while the farm is open: the well rises as soon as the server knows about it.
  const today = useTodayState()
  const settled = today.done.length - today.pending.length
  const told = useRef(settled)
  useEffect(() => {
    if (told.current === settled) return
    told.current = settled
    if (focused && started.current) void refresh() // out of focus: coming back asks anyway
  }, [settled, focused, refresh])

  // A quest can finish syncing after the player has already opened Pasture.
  // The bag query includes waiting rewards, even before they arrive on the farm.
  const { bag } = useRewardState()
  useEffect(() => {
    if (focused && started.current && bag && bag.mixed > farmNow().mixed) void refresh()
  }, [bag, focused, refresh])

  return { ready, failed, retry: refresh }
}
