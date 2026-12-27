/**
 * Time spent in the Bible reader, which is what reading gives seeds for (SQL `reading_tick` counts it and gives them). While the
 * reader is in front and in use, a tick every 30 seconds adds the time since the one before. It stays on the device, by local
 * day, until the server has it, so reading without a connection counts too.
 */
import { useSyncExternalStore } from 'react'
import { dayKey } from './quests'
import { readSaved, writeSaved } from './quest-store'

export const TICK_MS = 30_000
/** Without a touch, a scroll or a new chapter for this long, nobody is reading. */
export const IDLE_MS = 120_000
/** One tick is never more: the phone may have slept. */
const LONGEST_MS = 40_000
/** Two hours a day: the server accepts one from a phone without a connection. */
const MAX_SPANS = 240

/** From and to, in milliseconds. */
type Span = [number, number]
type Kept = Record<string, Span[]>

const keyOf = (userId: string) => `minutes:v1:${userId}`
let user: string | null = null
let kept: Kept = {}
let moved = -Infinity

const isSpan = (s: unknown): s is Span =>
  Array.isArray(s) && s.length === 2 && s.every((n) => Number.isFinite(n))
function parse(raw: string | null): Kept {
  try {
    const p = Object.entries(JSON.parse(raw ?? '{}') as Record<string, unknown>)
    return Object.fromEntries(p.map(([d, s]) => [d, Array.isArray(s) ? s.filter(isSpan) : []]))
  } catch {
    return {} // a broken copy
  }
}
function keep(day: string, spans: Span[]) {
  const { [day]: _, ...rest } = kept
  kept = spans.length ? { ...rest, [day]: spans } : rest
  if (user) writeSaved(keyOf(user), JSON.stringify(kept))
}

/** Loads what this player's phone still has to send. Idempotent. */
export function bindMinutes(userId: string | null) {
  if (userId === user) return
  user = userId
  setGift(false)
  kept = parse(userId && readSaved(keyOf(userId)))
}

/** The player touched, scrolled or turned a page. */
export const readerMoved = (now = Date.now()) => {
  moved = now
}

/** Is somebody reading? */
export const inUse = (now = Date.now()) => now < moved + IDLE_MS

// The server gave a gift for the minutes, and Woolly has not brought it yet (components/study/ReadingGift.tsx).
let gift = false
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
function setGift(next: boolean) {
  if (gift === next) return
  gift = next
  listeners.forEach((l) => l())
}
const getGift = () => gift
export const useReadingGift = () => useSyncExternalStore(subscribe, getGift, getGift)
export const giftBrought = () => setGift(false)

/** The reader was in front from `from` until now: what lies within two minutes of the last touch is kept. */
export function addReading(from: number, now = Date.now()) {
  const start = Math.max(from, now - LONGEST_MS),
    end = Math.min(now, moved + IDLE_MS)
  if (!user || end - start < 1000) return
  const day = dayKey(new Date(now)),
    spans = kept[day] ?? []
  if (spans.length < MAX_SPANS) keep(day, [...spans, [start, end]])
}

/** Spans that touch are one. In seconds before `now`, so the phone's clock need not be right. */
function ago(spans: Span[], now: number): Span[] {
  const all: Span[] = []
  for (const [from, to] of spans) {
    const last = all.at(-1)
    if (last && from >= last[0] && from <= last[1]) last[1] = Math.max(last[1], to)
    else all.push([from, to])
  }
  return all
    .map(([from, to]): Span => [(now - from) / 1000, Math.max(0, now - to) / 1000])
    .filter(([from, to]) => from - to >= 1)
}

/** What the server will never accept, however often it is asked. */
const refused = (e: unknown) => e instanceof Error && /bad (day|span)/.test(e.message)

// shortcut: a tick that failed is older than 40 seconds next time, so the server counts it as offline time (60 minutes a day).
// Upgrade when players with a poor connection read longer than that.
let sending = false
/** Sends what is kept, oldest day first. Answers how many seeds it gave. What does not get through waits for the next time. */
export async function sendMinutes(
  send: (day: string, spans: Span[]) => Promise<number>,
): Promise<number> {
  if (sending) return 0
  sending = true
  const who = user
  let gave = 0
  try {
    for (const day of Object.keys(kept).sort()) {
      const n = kept[day].length,
        spans = ago(kept[day], Date.now())
      try {
        if (spans.length) gave += await send(day, spans)
      } catch (e) {
        if (!refused(e)) break
      }
      if (user !== who) break
      keep(day, kept[day].slice(n)) // a tick may have come in meanwhile
    }
  } finally {
    sending = false
    if (gave && user === who) setGift(true)
  }
  return gave
}
