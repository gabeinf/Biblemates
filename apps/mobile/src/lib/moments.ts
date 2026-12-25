/**
 * What the one queue of full-screen moments (hooks/use-moments.ts) keeps outside React: which this player has seen, on the
 * device until the server has it too (streak_open is told on every read), the one that is about to show, and who has the screen.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { readSaved, writeSaved } from './quest-store'
import { mergeSeen, seenBy, type Moment, type Seen } from './shared-streak'

/** Where the queue may show something: nowhere else is the player between two things. */
export const TABS = ['/today', '/study', '/circle', '/quests', '/pasture', '/home']

const keyOf = (userId: string) => `moments:v1:${userId}`
let user: string | null = null
let seen: Seen = {}
let moment: Moment | null = null
let holds = 0
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
const tell = () => listeners.forEach((l) => l())

/** Loads this player's marks. Silent and idempotent, for use while rendering. */
export function bindMoments(userId: string | null) {
  if (userId === user) return
  user = userId
  seen = {}
  moment = null
  try {
    const s = userId ? (JSON.parse(readSaved(keyOf(userId)) ?? 'null') as Seen | null) : null
    if (s && typeof s === 'object') seen = s
  } catch {
    // a broken copy: the server has them
  }
}

export const getSeen = () => seen
export const useSeen = () => useSyncExternalStore(subscribe, getSeen, getSeen)
/** Marks never go back, whichever phone they come from. */
export function noteSeen(userId: string | null, more: Seen) {
  if (!userId || userId !== user) return
  const next = mergeSeen(seen, more)
  if (JSON.stringify(next) === JSON.stringify(seen)) return
  seen = next
  writeSaved(keyOf(userId), JSON.stringify(seen))
  tell()
}

/** The moment /together shows. Marked as seen when it is shown, so nothing brings it back. */
export const getMoment = () => moment
export const setMoment = (m: Moment | null) => {
  moment = m
}
export const noteShown = (m: Moment) => noteSeen(user, seenBy(m))

/** Something else has the screen (a sheet, a question): the queue waits. */
export function useHold(on: boolean) {
  useEffect(() => {
    if (!on) return
    holds++
    tell()
    return () => {
      holds--
      tell()
    }
  }, [on])
}
export const getHeld = () => holds > 0
export const useHeld = () => useSyncExternalStore(subscribe, getHeld, getHeld)
