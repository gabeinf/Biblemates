/** "Today in your circle": the server's items (SQL `circle_feed`) as the lines the Circle tab shows. */
import { firstName } from './circle-fire'
import { POST_MAX } from './circle-wall'
import { dayKey } from './quests'

export type FeedKind =
  | 'studied'
  | 'lit'
  | 'repaired'
  | 'plan'
  | 'joined'
  | 'prayer'
  | 'praise'
  | 'note'
  | 'prayed'
  | 'nudged'

export type FeedItem = {
  kind: FeedKind
  userId: string
  name: string | null
  /** When. Studying (`studied`, `lit`, `plan`) has only its `day`: the server does not say what time somebody studied. */
  at?: string
  day?: string
  /** Of `lit`: the streak's number. */
  n?: number
  /** Of `prayed`: what was asked for. */
  tag?: string
  /** The rest, of a `note`. */
  noteId?: string
  book?: string
  chapter?: number
  verses?: number[]
  body?: string
}
export type Feed = { alone: boolean; items: FeedItem[] }

export type FeedLine = {
  key: string
  userId: string
  day: string
  text: string
  /** The shared notes behind a `note` line. */
  notes: FeedItem[]
}

const WORDS: Record<FeedKind, string> = {
  studied: 'finished today’s study',
  lit: 'lit the last flame',
  repaired: 'repaired the streak',
  plan: 'finished a plan',
  joined: 'joined the circle',
  prayer: 'posted a prayer',
  praise: 'posted a praise',
  note: 'shared a note',
  prayed: 'prayed for you',
  nudged: 'nudged you',
}

const dayOf = (i: FeedItem) => i.day ?? dayKey(new Date(i.at ?? 0))
/** Within a day: the last flame, then what has a time, newest first, then who studied. */
const rank = (i: FeedItem) =>
  i.kind === 'lit' ? Infinity : i.kind === 'studied' ? 0 : Date.parse(i.at ?? '') || 0

/** The same kind by one person on one day is one line; newest first. */
export function feedLines(items: readonly FeedItem[], youId: string, now = new Date()): FeedLine[] {
  const lines = new Map<string, FeedLine>()
  const today = dayKey(now)
  const newest = (a: FeedItem, b: FeedItem) =>
    dayOf(b).localeCompare(dayOf(a)) || (rank(b) > rank(a) ? 1 : rank(b) < rank(a) ? -1 : 0)
  for (const i of [...items].sort(newest)) {
    const day = dayOf(i)
    const key = `${i.kind}:${i.userId}:${day}`
    let line = lines.get(key)
    if (!line) {
      const who = i.userId === youId ? 'You' : firstName(i.name)
      let words = WORDS[i.kind]
      if (i.kind === 'studied' && day < today) words = 'finished the day’s study'
      if (i.kind === 'lit' && i.n) words += `. Day ${i.n}, together`
      if (i.kind === 'prayed' && i.tag) words += `: ${i.tag[0].toUpperCase()}${i.tag.slice(1)}`
      line = { key, userId: i.userId, day, text: `${who} ${words}`, notes: [] }
      lines.set(key, line)
    }
    if (i.kind === 'note') line.notes.push(i)
  }
  return [...lines.values()]
}

/** A shared note holds what a wall post holds; a longer one is cut, the writer's own stays whole. */
export function clipShare(text: string) {
  const t = text.trim()
  return t.length <= POST_MAX ? t : `${t.slice(0, POST_MAX - 1).replace(/[\uD800-\uDBFF]$/, '')}…`
}
