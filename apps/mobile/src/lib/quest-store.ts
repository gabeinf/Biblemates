/**
 * The device's quest state: one record per signed-in user, persisted on the device so quests work offline.
 * Native uses expo-secure-store's sync API; web falls back to localStorage (same as reader-prefs).
 * Every change goes through the pure rules in quests.ts and then `commit`, which saves and notifies.
 */
import { Platform } from 'react-native'
import { getItem, setItem } from 'expo-secure-store'
import {
  claimCrate,
  completeQuest,
  emptyState,
  openedElsewhere,
  parseState,
  recordChapterRead,
  recordFireNight,
  rollover,
  settleClaim,
  type DailyQuestId,
  type PendingClaim,
  type QuestState,
} from './quests'

const storageKey = (userId: string) => `quests:v1:${userId}`

/** SecureStore throws on keys with anything but letters, digits, ".", "-" and "_" (the ":" in our keys), so native saves under a safe name. */
const secureKey = (key: string) => key.replace(/[^\w.-]/g, '_')

function read(key: string) {
  try {
    return (Platform.OS === 'web' ? globalThis.localStorage?.getItem(key) : getItem(secureKey(key))) ?? null
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(key, value)
    else setItem(secureKey(key), value)
  } catch {
    // best-effort: the in-memory state still works this session
  }
}

/** The same device storage, for the other per-user day stores (Today). */
export { read as readSaved, write as writeSaved }

let boundUser: string | null = null
let state: QuestState = emptyState(new Date())
const listeners = new Set<() => void>()

function commit(next: QuestState) {
  if (next === state) return
  state = next
  if (boundUser) write(storageKey(boundUser), JSON.stringify(state))
  listeners.forEach((l) => l())
}

/**
 * Loads (or clears, for null) the signed-in user's saved quests. Safe to call during render: it is idempotent
 * and silent, so call `notifyQuests()` from an effect afterwards to wake subscribers.
 */
export function bindQuestStore(userId: string | null, now = new Date()) {
  if (userId === boundUser) return
  boundUser = userId
  state = userId ? parseState(read(storageKey(userId)), now) : emptyState(now)
}

/** The user whose quests are loaded, so async work can tell when the account changed under it. */
export const getBoundQuestUser = () => boundUser

export const notifyQuests = () => listeners.forEach((l) => l())

export const getQuestState = () => state

export function subscribeQuests(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Applies the midnight / Sunday-evening resets. Call when the app returns to the foreground and at midnight. */
export const refreshQuests = (now = new Date()) => commit(rollover(state, now))

/** Finishes a daily quest. True only the first time that day. */
export function completeDaily(id: DailyQuestId, now = new Date()): boolean {
  const r = completeQuest(state, id, now)
  commit(r.state)
  return r.completed
}

/** A chapter was read (weekly "Read the Word", and Luke 2 for the daily quest). */
export function readChapter(bookId: string, chapter: number, now = new Date()): boolean {
  const r = recordChapterRead(state, bookId, chapter, now)
  commit(r.state)
  return r.completed
}

export const lightFireNight = (now = new Date()) => commit(recordFireNight(state, now))

/** Opens a crate; the seeds it is worth, or null if it was locked or already open. */
export function openCrate(tier: number, now = new Date()): number | null {
  const r = claimCrate(state, tier, now)
  if (!r) return null
  commit(r.state)
  return r.seeds
}

export const cratesOpened = (day: string, tiers: readonly number[]) =>
  commit(openedElsewhere(state, day, tiers))

export const settlePendingClaim = (c: Pick<PendingClaim, 'day' | 'tier'>) =>
  commit(settleClaim(state, c))
