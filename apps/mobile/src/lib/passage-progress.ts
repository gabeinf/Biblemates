/**
 * How far into a passage the reader is today: the seconds spent in it and whether its end was on screen. It decides when a
 * passage counts as read. Kept on the device for the day, so leaving and coming back continues.
 */
import { dayKey } from './quests'
import { readSaved, writeSaved } from './quest-store'
import { getBoundReadingUser } from './reading-store'

export type Progress = { secs: number; end: boolean }

/** Reading calmly, in words a minute. */
const PACE = 200
/** This long in a passage always counts. */
const ENOUGH_SECS = 180

/** Its end was on screen and a third of its reading time has passed, or three minutes in it. */
export const isRead = (p: Progress, words: number) =>
  p.secs >= ENOUGH_SECS || (p.end && p.secs >= (words / PACE) * 20)

const NONE: Progress = { secs: 0, end: false }
const keyOf = (userId: string) => `passages:v1:${userId}`
let user: string | null = null
let day = ''
let all: Record<string, Progress> = {}

function load(now: Date) {
  const u = getBoundReadingUser(),
    today = dayKey(now)
  if (u === user && today === day) return
  user = u
  day = today
  all = {}
  try {
    const p = JSON.parse((u && readSaved(keyOf(u))) || 'null') as {
      day: string
      all: typeof all
    } | null
    if (p?.day !== today) return
    for (const [k, v] of Object.entries(p.all))
      if (Number.isFinite(v?.secs)) all[k] = { secs: v.secs, end: v.end === true }
  } catch {
    // a broken copy: start again
  }
}

export function getProgress(passage: string, now = new Date()): Progress {
  load(now)
  return all[passage] ?? NONE
}
export function addProgress(
  passage: string,
  more: { secs?: number; end?: true },
  now = new Date(),
) {
  const p = getProgress(passage, now)
  all[passage] = { secs: p.secs + (more.secs ?? 0), end: p.end || !!more.end }
}
/** Not on every second: the caller saves now and then, and on leaving. */
export function saveProgress() {
  if (user) writeSaved(keyOf(user), JSON.stringify({ day, all }))
}
