/**
 * The journal: what the player wrote in their own words. Pure rules; journal-store.ts saves, use-journal-sync.ts sends.
 * Only its owner reads it: the text never goes into a session's ctx, analytics, logs, the circle or the chat.
 */
import { dayKey } from './quests'
import { ENTRY_KINDS, type EntryKind } from './session-scripts'

export type Entry = {
  id: string
  /** The local day it was written for, YYYY-MM-DD. */
  day: string
  kind: EntryKind
  /** As it was asked; empty for a free entry. */
  question: string
  body: string
  /** `PSA.23` or `PSA.23.1-2`. */
  ref: string | null
  createdAt: number
  editedAt: number
  /** Deleted entries stay, empty, so the server and another phone hear of it. */
  deleted?: boolean
}
export type Journal = {
  entries: Record<string, Entry>
  /** Ids the server has not had yet. */
  unsent: string[]
  /** Typed and not yet kept, with the id its entry has: `day:session:step:field`, `new`, or `edit:<id>`. */
  drafts: Record<string, { id: string; text: string }>
}

export const emptyJournal = (): Journal => ({ entries: {}, unsent: [], drafts: {} })

/** Saves an entry (new, edited or put back). Its edit time always moves forward, so it wins over what it replaces. */
export function putEntry(j: Journal, e: Omit<Entry, 'editedAt'>, now: number): Journal {
  const editedAt = Math.max(now, (j.entries[e.id]?.editedAt ?? 0) + 1)
  return {
    ...j,
    entries: { ...j.entries, [e.id]: { ...e, editedAt } },
    unsent: [...j.unsent.filter((id) => id !== e.id), e.id],
  }
}

export const removeEntry = (j: Journal, id: string, now: number): Journal => {
  const e = j.entries[id]
  return e ? putEntry(j, { ...e, question: '', body: '', ref: null, deleted: true }, now) : j
}

/** The server's rows: the newest edit of each entry wins, whichever phone made it. */
export function mergeEntries(j: Journal, rows: readonly Entry[]): Journal {
  const newer = rows.filter((r) => r.editedAt > (j.entries[r.id]?.editedAt ?? 0))
  if (!newer.length) return j
  const ids = new Set(newer.map((r) => r.id))
  return {
    ...j,
    entries: { ...j.entries, ...Object.fromEntries(newer.map((r) => [r.id, r])) },
    unsent: j.unsent.filter((id) => !ids.has(id)),
  }
}

/** The server has this version. One edited again while it was in flight stays to be sent. */
export const settleEntry = (j: Journal, sent: Pick<Entry, 'id' | 'editedAt'>): Journal =>
  j.entries[sent.id]?.editedAt === sent.editedAt
    ? { ...j, unsent: j.unsent.filter((id) => id !== sent.id) }
    : j

export const liveEntries = (j: Journal): Entry[] =>
  Object.values(j.entries)
    .filter((e) => !e.deleted)
    .sort((a, b) => b.createdAt - a.createdAt)

/** Written on the same date a month ago (the month's last day when it has no such date). */
export function monthAgo(entries: readonly Entry[], now: Date): Entry | undefined {
  const last = new Date(now.getFullYear(), now.getMonth(), 0).getDate()
  const day = dayKey(new Date(now.getFullYear(), now.getMonth() - 1, Math.min(now.getDate(), last)))
  return entries.find((e) => !e.deleted && e.day === day)
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)

const isEntry = (e: unknown): e is Entry =>
  isObj(e) &&
  typeof e.id === 'string' &&
  typeof e.day === 'string' &&
  ENTRY_KINDS.includes(e.kind as EntryKind) &&
  typeof e.question === 'string' &&
  typeof e.body === 'string' &&
  typeof e.createdAt === 'number' &&
  typeof e.editedAt === 'number'

/** Reads the saved JSON back. A session's drafts go with its day; a new or edited entry's wait for their writer. */
export function parseJournal(raw: string | null, now: Date): Journal {
  const fresh = emptyJournal()
  if (!raw) return fresh
  try {
    const p: unknown = JSON.parse(raw)
    if (!isObj(p) || !isObj(p.entries)) return fresh
    const entries = Object.fromEntries(
      Object.values(p.entries)
        .filter(isEntry)
        .map((e) => [e.id, e]),
    )
    const drafts = Object.entries(isObj(p.drafts) ? p.drafts : {}).filter(
      ([k, d]) =>
        (k.startsWith(dayKey(now)) || k === 'new' || k.startsWith('edit:')) &&
        isObj(d) &&
        typeof d.text === 'string',
    )
    return {
      entries,
      unsent: Array.isArray(p.unsent) ? p.unsent.filter((id) => id in entries) : [],
      drafts: Object.fromEntries(drafts) as Journal['drafts'],
    }
  } catch {
    return fresh
  }
}
