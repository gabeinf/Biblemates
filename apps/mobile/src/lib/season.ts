/**
 * The global season (SQL supabase/migrations/20261228150000_content_all.sql): what the server last said, kept on the device so the
 * road is there at once and offline. The server decides everything; nothing here gives or counts.
 */
import { useSyncExternalStore } from 'react'
import type { Gift } from '@biblemates/pasture'
import { qc } from '../theme/quests'
import { clothesName, type WearKind } from './closet'
import { readSaved, writeSaved } from './quest-store'
import { dayKey } from './quests'
import { kindWords } from './rewards'

/** What a stop or a level gives: a gift for the farm, or one thing to wear ("hat:star"). */
export type SeasonGift = Gift['c'] & { wear?: string }
export type Season = {
  id: string
  title: string
  starts: string
  ends: string
  stops: number
  /** One per stop, in order. */
  rewards: SeasonGift[]
  /** The shared goal, rising. */
  levels: { need: number; gift: SeasonGift }[]
  /** How the road is drawn. None: a server from before looks. */
  look?: string
}
/** `days`: stops I walked. `got`: the ones collected. `total`: stops walked by everyone. `next`: the one that begins soon. */
export type SeasonState = {
  season: Season | null
  days: number
  got: number[]
  total: number
  next?: Season | null
}

export type StopState = 'ahead' | 'ready' | 'got'
export const stopState = (s: SeasonState, stop: number): StopState =>
  s.got.includes(stop) ? 'got' : stop <= s.days ? 'ready' : 'ahead'

const isOn = (s: Season | null | undefined, now: Date): s is Season =>
  !!s && Date.parse(s.starts) <= now.getTime() && now.getTime() < Date.parse(s.ends)
/**
 * The season while it runs, and my walk on it, by this phone's clock; the server is asked before anything is given. The next
 * one takes over at its first moment, also without a connection: nobody has walked on it yet.
 */
export function running(
  s: SeasonState | null | undefined,
  now: Date,
): (SeasonState & { season: Season }) | null {
  if (isOn(s?.season, now)) return { ...s!, season: s!.season! }
  return isOn(s?.next, now) ? { season: s!.next!, days: 0, got: [], total: 0 } : null
}

/** "New Beginnings starts in 3 days", or null while nothing is planned for the next days. */
export function startsIn(s: SeasonState | null | undefined, now: Date): string | null {
  if (!s?.next || Date.parse(s.next.starts) <= now.getTime()) return null
  const n = Math.round(
    (Date.parse(dayKey(new Date(s.next.starts))) - Date.parse(dayKey(now))) / 86_400_000,
  )
  return `${s.next.title} starts ${n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`}`
}

/** The colors of a season's road; the night for a look from a newer server, or while none is known. */
export const roadLook = (s: Season | null | undefined) =>
  Object.hasOwn(qc.roads, s?.look ?? '')
    ? qc.roads[s!.look as keyof typeof qc.roads]
    : qc.roads.night

/** How many stops wait to be collected: the red dot. */
export function collectable(s: SeasonState | null | undefined, now: Date) {
  const on = running(s, now)
  if (!on) return 0
  return Array.from({ length: on.days }, (_, i) => i + 1).filter(
    (n) => stopState(on, n) === 'ready',
  ).length
}

/** "9d 21h left" until `ends`, one moment for everyone. */
export function timeLeft(ends: string, now: Date) {
  const mins = Math.max(0, Math.floor((Date.parse(ends) - now.getTime()) / 60_000))
  const [d, h] = [Math.floor(mins / 1440), Math.floor((mins % 1440) / 60)]
  return d || h ? `${d}d ${h}h left` : `${mins}m left`
}

/** Where the shared bar stands: each level is an equal part of it, however far apart their numbers are. */
export function goalFraction(total: number, levels: Season['levels']) {
  const i = levels.findIndex((l) => total < l.need)
  if (i < 0) return 1
  const from = i ? levels[i - 1].need : 0
  return (i + (total - from) / (levels[i].need - from)) / levels.length
}

const wearOf = (k: string) => k.split(':') as [WearKind, string]
/** "20 coins", "3 rich packets", "Star lantern", "Evergreen wreath". */
export function seasonWords(g: SeasonGift): string {
  if (!g.wear) return kindWords(g) || 'A surprise' // from a newer season than this app
  const name = clothesName(...wearOf(g.wear))
  return name[0].toUpperCase() + name.slice(1)
}

// ---------------------------------------------------------------- the store
const keyOf = (userId: string) => `season:v1:${userId}`
let user: string | null = null
/** Undefined: not known yet. Null: the server has no seasons. */
let state: SeasonState | null | undefined
const listeners = new Set<() => void>()

/** Loads this player's last copy. Silent and idempotent, for use while rendering. */
export function bindSeason(userId: string | null) {
  if (userId === user) return
  user = userId
  state = undefined
  try {
    const s = userId ? (JSON.parse(readSaved(keyOf(userId)) ?? 'null') as SeasonState | null) : null
    if (s && Array.isArray(s.got)) state = s
  } catch {
    // a broken copy: the server has it
  }
}

/** The server's answer for `userId`. Nothing is ever taken away, so a late answer never undoes a newer one. */
export function setSeason(userId: string | null, next: SeasonState | null) {
  if (!userId || userId !== user) return
  const same = !!state && !!next && !!next.season && state.season?.id === next.season.id
  state = same
    ? {
        ...next!,
        days: Math.max(next!.days, state!.days),
        got: [...new Set([...state!.got, ...next!.got])],
        total: Math.max(next!.total, state!.total),
      }
    : next
  writeSaved(keyOf(userId), JSON.stringify(state))
  listeners.forEach((l) => l())
}

export const getSeason = () => state
export const seasonUser = () => user
export const useSeason = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    getSeason,
    getSeason,
  )
