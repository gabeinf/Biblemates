/**
 * What the app gives for goals, quests and reading, the same on every screen: packets for the farm, or, until the server has
 * the pasture_gifts migration, the old seeds. Amounts mirror supabase/migrations/20261225130000_pasture_gifts.sql (a Jest
 * test keeps them in sync). Screens read `useRewards()`; hooks/use-rewards.ts keeps the store in step with the server.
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
import { LESSON_SEEDS } from './onboarding-lesson'
import { readSaved, writeSaved } from './quest-store'
import {
  CRATES,
  dayKey,
  SEEDS_PER_QUEST,
  WEEKLY_QUESTS,
  weekKey,
  weeklyProgress,
  type QuestState,
  type WeeklyId,
} from './quests'
import { readOn, SEEDS_PER_READING, type Base } from './reading-state'
import { SEEDS_PER_DAY, SEEDS_PER_REFLECTION } from './seeds'
import { GOAL_SEEDS } from './today-goals'

export const IN_BAG = 'In your bag at the pasture'

/** What the server knows about the farm. `mixed`: mixed seeds in the bag, collected or on their way there. */
export type Bag = {
  mixed: number
  farm: { day: number; fd: number; ch: number } | null
  /** The last day whose reading seed was given: by a chapter or by a finished study day. */
  read?: string | null
  /** `tree`: all three of this week give a sapling (the first six do). */
  week: { week: string; n: Record<WeeklyId, number>; tree: boolean } | null
}
/** `on`: the server gives gifts. Off until it has said so once. */
export type RewardState = {
  on: boolean
  /** The server has said which: until then no balance is shown, since the old one may be spent. */
  known?: boolean
  bag: Bag | null
}

/** `n` packets of crop `k`. `words` say all of it ("5 melon seeds"); `name` is the crop's, empty for mixed seeds. */
export type Reward = { n: number; k: string; words: string; name: string }
export type Rewards = {
  goal: Reward
  quest: Reward
  /** By crate tier. */
  crates: Reward[]
  weekly: Record<WeeklyId, Reward>
  /** For all three weekly quests. Null: nothing. */
  allWeekly: Reward | null
  /** A chapter: every one of the day before gifts, now only the first. */
  reading: Reward
  reflection: Reward
  day: Reward
  lesson: Reward
}

const GOAL = { mixed: 1 },
  RICH = { rich: 5 }
export const CRATE_GIFTS: readonly Gift['c'][] = [{ mixed: 1 }, { mixed: 2 }, { good: 1 }]

/** `n` mixed seeds, or `n` of the old ones. */
export const seedWords = (on: boolean, n: number) =>
  on ? packWords({ k: 'mixed', n }) : `${n} seeds`

const seeds = (n: number): Reward => ({ n, k: 'mixed', words: seedWords(false, n), name: '' })
const weeklyOf = (make: (id: WeeklyId) => Reward) =>
  Object.fromEntries(WEEKLY_QUESTS.map((w) => [w.id, make(w.id)])) as Record<WeeklyId, Reward>
const OLD: Rewards = {
  goal: seeds(GOAL_SEEDS),
  quest: seeds(SEEDS_PER_QUEST),
  crates: CRATES.map((c) => seeds(c.seeds)),
  weekly: weeklyOf((id) => seeds(WEEKLY_QUESTS.find((w) => w.id === id)!.seeds)),
  allWeekly: null,
  reading: seeds(SEEDS_PER_READING),
  reflection: seeds(SEEDS_PER_REFLECTION),
  day: seeds(SEEDS_PER_DAY),
  lesson: seeds(LESSON_SEEDS),
}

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
export function rewardsOf(s: RewardState, now: Date): Rewards {
  if (!s.on) return OLD
  const at = farmAt(s.bag, now)
  const gift = (id: string, c: Gift['c']) => {
    const [p] = giftPacks({ id, c }, at)
    return plain(p.n, p.k)
  }
  const mixed = gift('', GOAL),
    week = `weekly:${s.bag?.week?.week ?? weekKey(now)}`
  return {
    goal: mixed,
    quest: mixed,
    crates: CRATE_GIFTS.map((c, i) => gift(`crate:${dayKey(now)}:${i}`, c)),
    weekly: weeklyOf((id) => gift(`${week}:${id}`, RICH)),
    allWeekly: gift(`${week}:all`, s.bag?.week?.tree === false ? RICH : { tree: 1 }),
    reading: mixed,
    reflection: mixed,
    day: mixed,
    lesson: mixed,
  }
}

/** Weekly progress as the server counts it (it pays by that); the phone's own count until it has answered for this week. */
export function weeklyCount(s: RewardState, quests: QuestState, id: WeeklyId, now: Date): number {
  const w = s.bag?.week
  if (!s.on || w?.week !== weekKey(now)) return weeklyProgress(quests, id)
  return Math.min(w.n[id] ?? 0, WEEKLY_QUESTS.find((q) => q.id === id)!.target)
}

/** Did the server already give today's one reading seed? */
export const readingGiven = (s: RewardState, now: Date) => s.on && s.bag?.read === dayKey(now)
/** Does finishing a chapter now still give something? Before gifts every chapter did, now the first of the day. */
export const readingPays = (s: RewardState, view: Base, now: Date) =>
  !s.on || !(readingGiven(s, now) || readOn(view, dayKey(now)))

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
    c.mixed && seedWords(true, c.mixed),
    c.good && `${c.good} good packet${c.good === 1 ? '' : 's'}`,
    c.rich && `${c.rich} rich packets`,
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
const saved = readSaved(ON)
let state: RewardState = { on: saved === '1', known: saved !== null, bag: null }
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
/** Which rewards the server gives. */
export function setGiftsOn(on: boolean) {
  if (state.known && on === state.on) return
  writeSaved(ON, on ? '1' : '0')
  commit({ ...state, on, known: true })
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
export const useRewards = (now = new Date()): Rewards => rewardsOf(useRewardState(), now)
