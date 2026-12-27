/**
 * What the app gives for goals and quests, the same on every screen: packets for the farm. Null until the server has said that
 * it gives them, and then a screen shows no reward. Amounts mirror supabase/migrations/20261227120000_reward_amounts.sql, and for
 * the week 20261227130000_content_schedule.sql (a Jest test keeps them in sync). Screens read `useRewards()`; hooks/use-rewards.ts keeps the store in step with the server.
 * Reading gives by the time spent, not by the chapter: lib/reading-minutes.ts.
 */
import { useSyncExternalStore } from 'react'
import {
  DAWN,
  giftFrom,
  giftPacks,
  packWords,
  PA,
  type FarmAt,
  type Gift,
} from '@biblemates/pasture'
import { readSaved, writeSaved } from './quest-store'
import { dayKey, weekKey, weeklyProgress, type QuestState, type WeeklyId } from './quests'

export const IN_BAG = 'In your bag at the pasture'

/** What the server knows about the farm. `mixed`: mixed seeds in the bag, collected or on their way there. */
export type Bag = {
  mixed: number
  farm: { day: number; fd: number; ch: number } | null
  week: { week: string; n: Partial<Record<WeeklyId, number>> } | null
}
/** `on`: the server gives gifts. Off until it has said so once. */
export type RewardState = {
  on: boolean
  bag: Bag | null
}

/** `n` packets of crop `k`. `words` say all of it ("5 melon seeds"); `name` is the crop's, empty for mixed seeds. */
export type Reward = { n: number; k: string; words: string; name: string }
export type Rewards = {
  goal: Reward
  quest: Reward
  crate: Reward
  weekly: Record<WeeklyId, Reward>
  reflection: Reward
  lesson: Reward
}

const ONE: Gift['c'] = { mixed: 1 }
/** A rich packet is one of the chapter's best crops. */
export const WEEKLY_GIFTS: Record<WeeklyId, Gift['c']> = {
  'read-word': { rich: 1 },
  pray: { mixed: 5 },
  'circle-fire': { mixed: 5 },
  gratitude: { mixed: 5 },
  verse: { mixed: 5 },
  question: { mixed: 5 },
}

export const seedWords = (n: number) => packWords({ k: 'mixed', n })

/** Farm days since 1970 on this phone's clock, turning at 6 AM. The server's home zone may differ by a few hours. */
const localFarmDay = (now: Date) =>
  Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000 - DAWN * 3600_000) / 86_400_000)
/** Where the farm will be when it is opened now: days missed since the last visit are played then. */
export const farmAt = (bag: Bag | null, now: Date): FarmAt =>
  bag?.farm
    ? { day: bag.farm.day + Math.max(0, localFarmDay(now) - bag.farm.fd), ch: bag.farm.ch }
    : { day: 1, ch: 1 }

const plain = (n: number, k: string): Reward => ({
  n,
  k,
  words: packWords({ k, n }),
  name: k === 'mixed' ? '' : PA.C[k].name,
})
export function rewardsOf(s: RewardState, now: Date): Rewards | null {
  if (!s.on) return null
  const at = farmAt(s.bag, now)
  const gift = (id: string, c: Gift['c']) => {
    const [p] = giftPacks({ id, c }, at)
    return plain(p.n, p.k)
  }
  const mixed = gift('', ONE),
    week = `weekly:${s.bag?.week?.week ?? weekKey(now)}`
  return {
    goal: mixed,
    quest: mixed,
    crate: mixed,
    weekly: Object.fromEntries(
      Object.entries(WEEKLY_GIFTS).map(([id, c]) => [id, gift(`${week}:${id}`, c)]),
    ) as Record<WeeklyId, Reward>,
    reflection: mixed,
    lesson: mixed,
  }
}

/** Weekly progress as the server counts it (it pays by that); the phone's own count until it has answered for this week. */
export function weeklyCount(
  s: RewardState,
  quests: QuestState,
  q: { id: WeeklyId; target: number },
  now: Date,
): number {
  const w = s.bag?.week
  const n = s.on && w?.week === weekKey(now) ? w.n[q.id] : undefined
  return n === undefined ? weeklyProgress(quests, q) : Math.min(n, q.target)
}

/** A server from before 20261227130000: it counts and pays the first set only, every week. */
export const fixedWeek = (s: RewardState) => s.on && !!s.bag?.week && !('verse' in s.bag.week.n)

/** One gift as the server has it. `claimed_at`: when the farm collected it. */
export type GiftRow = {
  ref: string
  source: string
  contents: Gift['c']
  created_at: string
  claimed_at: string | null
}
export type GiftDay = { day: string; gifts: { id: string; from: string; words: string }[] }

/** Collected packets go by their kind: which crop it was depended on the farm's season then. */
export const kindWords = (c: Gift['c']) =>
  [
    c.mixed && seedWords(c.mixed),
    c.good && `${c.good} good packet${c.good === 1 ? '' : 's'}`,
    c.rich && `${c.rich} rich packet${c.rich === 1 ? '' : 's'}`,
    c.tree && 'A tree sapling',
    c.coins && `${c.coins} coins`,
    c.repair && (c.repair === 1 ? 'A streak repair' : `${c.repair} streak repairs`),
    ...Object.keys(c).map((k) => PA.D[k]?.name),
  ]
    .filter(Boolean)
    .join(', ')
const giftWords = (g: GiftRow, at: FarmAt) =>
  g.claimed_at || g.contents.coins
    ? kindWords(g.contents)
    : giftPacks({ id: g.ref, c: g.contents }, at).map(packWords).join(', ')

/** Newest day first; rows arrive newest first. Local calendar days. */
export function groupGiftsByDay(rows: GiftRow[], at: FarmAt): GiftDay[] {
  const days: GiftDay[] = []
  for (const g of rows) {
    const day = dayKey(new Date(g.created_at))
    if (days.at(-1)?.day !== day) days.push({ day, gifts: [] })
    days.at(-1)!.gifts.push({
      id: g.ref,
      from: g.source === 'old' ? 'Barnaby, for your old seeds' : giftFrom(g.source),
      words: giftWords(g, at),
    })
  }
  return days
}

// ---------------------------------------------------------------- the store
const ON = 'rewards:gifts'
const bagKey = (userId: string) => `rewards:bag:${userId}`

let user: string | null = null
let state: RewardState = { on: readSaved(ON) === '1', bag: null }
const listeners = new Set<() => void>()
const commit = (next: RewardState) => {
  state = next
  listeners.forEach((l) => l())
}

export const getRewardState = () => state
export const getRewards = (now = new Date()) => rewardsOf(state, now)

/** Loads what this player's bag held last time, so numbers do not jump from zero. Silent, for use while rendering. */
export function bindRewards(userId: string | null) {
  if (userId === user) return
  user = userId
  let bag: Bag | null = null
  try {
    bag = userId ? (JSON.parse(readSaved(bagKey(userId)) ?? 'null') as Bag | null) : null
  } catch {
    // a broken copy: the server has it
  }
  state = { ...state, bag }
}
/** Does the server give gifts? */
export function setGiftsOn(on: boolean) {
  if (on === state.on) return
  writeSaved(ON, on ? '1' : '0')
  commit({ ...state, on })
}
/** The server's answer for `userId`. */
export function setBag(userId: string, bag: Bag) {
  if (userId !== user) return
  writeSaved(bagKey(userId), JSON.stringify(bag))
  commit({ ...state, bag })
}

/** What the pasture itself shows, on leaving it: newer than the server's answer until its last save is in. */
export function noteFarm(now: Pick<Bag, 'mixed' | 'farm'>) {
  if (user && state.bag) setBag(user, { ...state.bag, ...now })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const useRewardState = () => useSyncExternalStore(subscribe, getRewardState, getRewardState)
export const useRewards = (now = new Date()): Rewards | null => rewardsOf(useRewardState(), now)
