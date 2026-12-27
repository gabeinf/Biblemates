/**
 * Guided sessions: the device's per-day state as pure rules (the store in session-store.ts saves and notifies).
 * Same shape as today-goals.ts: every function takes the clock, so the local-midnight rules are testable.
 *
 *  - `done`      sessions finished today. One-way: a second finish changes nothing, so a double tap never pays twice.
 *  - `progress`  Resume: where the user left each session today, with what they had chosen. Gone at local midnight.
 *  - `pending`   finished sessions the server has not confirmed yet; they keep their own day and are replayed until it does.
 *  - `saves`     the latest unsent Resume point per session (so a second device or a reinstall can resume too).
 * The server (supabase/migrations/..._guided_sessions.sql) is idempotent per user, session and day, so any replay is safe.
 */
import { dayKey } from './quests'
import { isSessionId, type Ctx, type SessionId } from './session-scripts'

export type Progress = { step: number; ctx: Ctx }
export type PendingSession = { day: string; id: SessionId; ctx: Ctx }
export type PendingSave = { day: string; id: SessionId; step: number; ctx: Ctx }

export type SessionState = {
  day: string
  done: SessionId[]
  progress: Partial<Record<SessionId, Progress>>
  pending: PendingSession[]
  saves: PendingSave[]
}

export const emptySessions = (now: Date): SessionState => ({
  day: dayKey(now),
  done: [],
  progress: {},
  pending: [],
  saves: [],
})

/** New local day: yesterday's done sessions and Resume points clear. Unsent items keep their own day and still reach the server. */
export const rolloverSessions = (s: SessionState, now: Date): SessionState =>
  s.day === dayKey(now) ? s : { ...s, day: dayKey(now), done: [], progress: {} }

/** The user left mid-way: remember the step and what they chose, and queue it for the server (replacing an older unsent save). */
export function saveProgress(
  s0: SessionState,
  id: SessionId,
  step: number,
  ctx: Ctx,
  now: Date,
): SessionState {
  const s = rolloverSessions(s0, now)
  if (s.done.includes(id)) return s
  return {
    ...s,
    progress: { ...s.progress, [id]: { step, ctx } },
    saves: [
      ...s.saves.filter((p) => !(p.day === s.day && p.id === id)),
      { day: s.day, id, step, ctx },
    ],
  }
}

/** Starting over (or finishing) forgets the Resume point. */
export function clearProgress(s: SessionState, id: SessionId): SessionState {
  if (!s.progress[id] && !s.saves.some((p) => p.id === id && p.day === s.day)) return s
  const progress = { ...s.progress }
  delete progress[id]
  return { ...s, progress, saves: s.saves.filter((p) => !(p.day === s.day && p.id === id)) }
}

export type Finish = {
  state: SessionState
  /** True only the first time that day. */
  completed: boolean
  /** The first session of the day: the streak moves (`Streak +1`) instead of staying safe. */
  first: boolean
}

/** Finishes a session. One-way and idempotent: a second call changes nothing. */
export function finishSession(s0: SessionState, id: SessionId, ctx: Ctx, now: Date): Finish {
  const s = rolloverSessions(s0, now)
  if (s.done.includes(id)) return { state: s, completed: false, first: false }
  const cleared = clearProgress(s, id)
  return {
    state: {
      ...cleared,
      done: [...cleared.done, id],
      pending: [...cleared.pending, { day: cleared.day, id, ctx }],
    },
    completed: true,
    first: s.done.length === 0,
  }
}

/** The server has the completion: stop retrying. */
export const settleSession = (
  s: SessionState,
  p: Pick<PendingSession, 'day' | 'id'>,
): SessionState => ({
  ...s,
  pending: s.pending.filter((q) => !(q.day === p.day && q.id === p.id)),
})

/** The server refused the completion for good: undo the optimistic done (only while it is still today's). */
export const rollbackSession = (
  s: SessionState,
  p: Pick<PendingSession, 'day' | 'id'>,
): SessionState => {
  const next = settleSession(s, p)
  return next.day === p.day ? { ...next, done: next.done.filter((k) => k !== p.id) } : next
}

export const settleSave = (s: SessionState, p: PendingSave): SessionState => ({
  ...s,
  saves: s.saves.filter((q) => !(q.day === p.day && q.id === p.id && q.step === p.step)),
})

/** What the server holds for today. Done sessions are unioned (another device finished one); a Resume point only fills a gap. */
export function mergeServerSessions(
  s: SessionState,
  server: {
    day: string
    done: readonly string[]
    progress: readonly { id: string; step: number; ctx: Ctx }[]
  },
): SessionState {
  if (server.day !== s.day) return s
  const known = server.done.filter((id): id is SessionId => isSessionId(id) && !s.done.includes(id))
  const done = known.length ? [...s.done, ...known] : s.done
  let progress = s.progress
  for (const id of known)
    if (progress[id])
      progress = Object.fromEntries(Object.entries(progress).filter(([k]) => k !== id))
  for (const p of server.progress)
    if (
      isSessionId(p.id) &&
      !done.includes(p.id) &&
      !progress[p.id] &&
      !s.saves.some((q) => q.id === p.id && q.day === s.day)
    )
      progress = { ...progress, [p.id]: { step: p.step, ctx: p.ctx } }
  return done === s.done && progress === s.progress ? s : { ...s, done, progress }
}

// ---------------------------------------------------------------- saved copy

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown): v is string => typeof v === 'string'

/** A saved ctx must be plain text or lists of text, and small: it is user-visible and goes to the server. */
export function cleanCtx(v: unknown): Ctx {
  const out: Ctx = {}
  if (!isObj(v)) return out
  for (const [k, x] of Object.entries(v).slice(0, 12)) {
    if (str(x)) out[k] = x.slice(0, 200)
    else if (Array.isArray(x) && x.every(str)) out[k] = x.slice(0, 8).map((y) => y.slice(0, 80))
  }
  return out
}

/** Reads the saved JSON back. Anything unexpected falls back to a fresh day. */
export function parseSessions(raw: string | null, now: Date): SessionState {
  const fresh = emptySessions(now)
  if (!raw) return fresh
  try {
    const p: unknown = JSON.parse(raw)
    if (!isObj(p)) return fresh
    const progress: SessionState['progress'] = {}
    if (isObj(p.progress))
      for (const [id, v] of Object.entries(p.progress))
        if (isSessionId(id) && isObj(v) && Number.isInteger(v.step) && (v.step as number) >= 0)
          progress[id] = { step: v.step as number, ctx: cleanCtx(v.ctx) }
    const list = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : [])
    return rolloverSessions(
      {
        day: str(p.day) ? p.day : fresh.day,
        done: Array.isArray(p.done) ? p.done.filter(isSessionId) : [],
        progress,
        pending: list(p.pending)
          .filter((q) => str(q.day) && isSessionId(q.id))
          .map((q) => ({ day: q.day as string, id: q.id as SessionId, ctx: cleanCtx(q.ctx) })),
        saves: list(p.saves)
          .filter((q) => str(q.day) && isSessionId(q.id) && Number.isInteger(q.step))
          .map((q) => ({
            day: q.day as string,
            id: q.id as SessionId,
            step: q.step as number,
            ctx: cleanCtx(q.ctx),
          })),
      },
      now,
    )
  } catch {
    return fresh
  }
}

/** "Resume · step 2 of 3" for a Today row. */
export const resumeLabel = (p: Progress, total: number) =>
  `Resume · step ${Math.min(p.step + 1, total)} of ${total}`
/** The quest card's bar text and fill (0..1): "2 steps", "Step 2 of 3" (partly full) or "Done". */
export function questBar(done: boolean, p: Progress | undefined, total: number) {
  if (done) return { text: 'Done', fill: 1 }
  if (p) {
    const step = Math.min(p.step, total - 1) // the session may have become a shorter one since
    return { text: `Step ${step + 1} of ${total}`, fill: step / total }
  }
  return { text: `${total} steps`, fill: 0 }
}
