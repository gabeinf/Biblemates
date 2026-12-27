/**
 * The last answers of the server that the tabs open with, kept on the device so a cold start shows them at once and
 * refreshes quietly. One account at a time: the copy names its owner, is ignored for anyone else, and goes on sign-out.
 * Same storage as the look store. Study's reading, Today and Quests keep their own per-user copies (reading-store.ts…).
 */
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { readSaved, writeSaved } from './quest-store'

const KEY = 'saved-queries:v1'
const WRITE_MS = 1000
/** However recent the copy is, a cold start asks the server again. Not 0: React Query reads that as "never loaded". */
const LONG_AGO = 1

type Entry = { key: QueryKey; data: unknown }
type Saved = { user: string; entries: Record<string, Entry> }

const KEPT = ['circle', 'members', 'circleStudy', 'circleTonight', 'sheep-looks', 'appConfig']
/** Where a query is kept, or null for one that is not. One place per kind: the newest wins. */
function slot(key: QueryKey): string | null {
  const [kind, sub, part] = key
  if (kind === 'seeds') return sub === 'balance' ? 'seeds' : null
  if (kind === 'streak') return part === 'history' ? 'streak' : part === 'shared' ? 'sharedStreak' : null
  return KEPT.includes(kind as string) ? (kind as string) : null
}

let bound: string | null | undefined
let saved: Saved | null = null
let restoring = false
let timer: ReturnType<typeof setTimeout> | undefined

function load(user: string): Saved {
  try {
    const s = JSON.parse(readSaved(KEY) || 'null') as Saved | null
    if (s?.user === user && s.entries && typeof s.entries === 'object') return s
  } catch {
    // a corrupt copy: the server has it all
  }
  return { user, entries: {} }
}

/**
 * Puts the signed-in user's last known answers in the cache; for null (signed out) forgets them, on the device too.
 * Safe to call during render, like `bindQuestStore`: idempotent, and nothing is watching the cache yet.
 */
export function bindSaved(qc: QueryClient, user: string | null) {
  if (user === bound) return
  clearTimeout(timer)
  timer = undefined
  saved = null
  if (bound) qc.clear()
  bound = user
  if (!user) return writeSaved(KEY, '')
  saved = load(user)
  restoring = true
  for (const e of Object.values(saved.entries))
    if (Array.isArray(e?.key) && e.data !== undefined)
      qc.setQueryData(e.key, e.data, { updatedAt: LONG_AGO })
  restoring = false
}

/** Writes what is waiting: a moment after an answer, and at once when the app goes to the background. */
export function flushSaved() {
  if (timer === undefined) return
  clearTimeout(timer)
  timer = undefined
  if (saved) writeSaved(KEY, JSON.stringify(saved))
}

/** Keeps the copy up to date for the life of the app. */
export function keepSaved(qc: QueryClient) {
  const cache = qc.getQueryCache()
  return cache.subscribe((e) => {
    if (e.type !== 'updated' || e.action.type !== 'success' || !saved || restoring) return
    const { queryKey: key, queryHash, state } = e.query
    const at = slot(key)
    // an answer that lands after its account signed out belongs to a query the cache has already dropped
    if (!at || state.data === undefined || cache.get(queryHash) !== e.query) return
    saved.entries[at] = { key, data: state.data }
    timer ??= setTimeout(flushSaved, WRITE_MS)
  })
}
