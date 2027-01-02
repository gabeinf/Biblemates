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
  countDay,
  dayKey,
  emptyState,
  openedElsewhere,
  parseState,
  recordChapterRead,
  rollover,
  setCircle,
  settleClaim,
  type DailyQuestId,
  type PendingClaim,
  type QuestState,
  type WeeklyId,
} from './quests'
import {
  dailyFor,
  noteDay,
  parseContent,
  parseHad,
  type Content,
  type ContentRows,
} from './content'
import { readLocal, writeLocal } from './pasture-storage'
import { bundledSource, setScriptSource } from './session-scripts'

const storageKey = (userId: string) => `quests:v1:${userId}`

/** SecureStore throws on keys with anything but letters, digits, ".", "-" and "_" (the ":" in our keys), so native saves under a safe name. */
const secureKey = (key: string) => key.replace(/[^\w.-]/g, '_')

function read(key: string) {
  try {
    return (
      (Platform.OS === 'web' ? globalThis.localStorage?.getItem(key) : getItem(secureKey(key))) ??
      null
    )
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

// ---------------------------------------------------------------- what the quests are: the rows are the same for every player
const CONTENT = 'content:v1'
let content: Content = parseContent(parsed(read(CONTENT)))

function parsed(raw: string | null): unknown {
  try {
    return JSON.parse(raw ?? 'null')
  } catch {
    return null
  }
}

/** The published rows, as the server has them now. */
export function setContent(rows: ContentRows) {
  const raw = JSON.stringify(rows)
  if (raw === read(CONTENT)) return
  write(CONTENT, raw)
  content = parseContent(rows, content.had)
  noteToday(new Date())
  notifyQuests()
}
export const getContent = () => content

const hadKey = (userId: string) => `had:v1:${userId}`
/** Remembers what today is about, so that it does not come back soon. Changes nothing on the screen: today stays what it is. */
function noteToday(now: Date) {
  if (!boundUser) return
  const had = noteDay(content, dayKey(now))
  if (had === content.had) return
  content = { ...content, had }
  writeLocal(hadKey(boundUser), JSON.stringify(had))
}
export const getDaily = (now = new Date()) => dailyFor(content, dayKey(now))
setScriptSource({ get: (id) => getDaily().scripts[id] ?? bundledSource.get(id) })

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
  content = { ...content, had: userId ? parseHad(parsed(readLocal(hadKey(userId)))) : {} }
  noteToday(now)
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
export const refreshQuests = (now = new Date()) => {
  noteToday(now)
  commit(rollover(state, now))
}

/** Finishes a daily quest. True only the first time that day. */
export function completeDaily(id: DailyQuestId, now = new Date()): boolean {
  const r = completeQuest(state, id, now)
  commit(r.state)
  return r.completed
}

/** A chapter was read (weekly "Read the Word", and the chapter of today's read quest). */
export function readChapter(bookId: string, chapter: number, now = new Date()): boolean {
  const r = recordChapterRead(state, bookId, chapter, now, getDaily(now).passage)
  commit(r.state)
  return r.completed
}

/** A day for a weekly quest. */
export const countWeekly = (id: WeeklyId, now = new Date()) => commit(countDay(state, id, now))

/** Who else is in the circle, and whose open request is the Circle quest. */
export const setCircleNow = (c: Pick<QuestState, 'team' | 'circle'>, now = new Date()) =>
  commit(setCircle(state, c, now))

/** Opens a crate. False if it was locked or already open. */
export function openCrate(tier: number, now = new Date()): boolean {
  const next = claimCrate(state, tier, now)
  if (next) commit(next)
  return !!next
}

export const cratesOpened = (day: string, tiers: readonly number[]) =>
  commit(openedElsewhere(state, day, tiers))

export const settlePendingClaim = (c: Pick<PendingClaim, 'day' | 'tier'>) =>
  commit(settleClaim(state, c))
