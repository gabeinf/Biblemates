/**
 * What finishing a session means for the rest of the app. The Session screen calls `finishGuided`; nothing else
 * finishes a session except the Study reader finishing today's reading (`readFinishedInStudy`), so the two stay in step.
 * Every effect is idempotent underneath, so a session finished twice (or from two places) changes nothing the second time.
 */
import { applyServerSessions, completeSession } from './session-store'
import { questEvents } from './quest-events'
import { completeDaily } from './quest-store'
import { dayKey } from './quests'
import { finishReading } from './reading-store'
import { completeTodayGoal } from './today-store'
import { track } from './analytics'
import { getScript, isSessionId, type Ctx, type Passage, type SessionId } from './session-scripts'
import type { Plan } from './plans'

export type FinishInfo = {
  completed: boolean
  first: boolean
  /** Seeds the Study reading paid on top (15), when this was the chapter's first read today. */
  readPaid: boolean
  /** It was the first chapter of the day (what pays once rewards go to the pasture). */
  readFirst: boolean
  /** The Study plan day this finished, if any: "Psalms day 6 is checked off too". */
  plan: { plan: Plan; day: number } | null
}

const NONE: FinishInfo = {
  completed: false,
  first: false,
  readPaid: false,
  readFirst: false,
  plan: null,
}

export function finishGuided(
  id: SessionId,
  ctx: Ctx,
  passage: Passage,
  now = new Date(),
): FinishInfo {
  const r = completeSession(id, ctx, now)
  if (!r.completed) return NONE
  const script = getScript(id)
  let info: FinishInfo = { ...NONE, completed: true, first: r.first }
  if (script.goal) completeTodayGoal(script.goal, now)
  switch (script.quest) {
    case 'read-luke-2':
      questEvents.chapterRead('LUK', 2)
      break
    case 'answer-question':
      questEvents.questionAnswered()
      break
    case 'memorize-verse':
      questEvents.verseMemorized()
      break
    case 'practice-gratitude':
      questEvents.gratitudePracticed()
      break
    case 'circle-prayed':
      questEvents.circlePrayed()
      break
  }
  if (id === 'read') {
    // Same as "Done reading" in the Study reader: finishes the plan day if this is it, pays the chapter once, counts toward "Read the Word".
    const read = finishReading(passage.book, passage.chapter, now)
    questEvents.chapterRead(passage.book, passage.chapter)
    info = { ...info, readPaid: read.paid, readFirst: read.first, plan: read.finished }
  }
  track('session_completed', { session: id })
  return info
}

/**
 * What the server has for today. A session finished on another phone (or before a reinstall) finished its quest too: without this
 * the card stayed open, and playing it again could not close it, since a session counts once a day.
 */
export function heardSessions(
  server: Parameters<typeof applyServerSessions>[0],
  now = new Date(),
) {
  applyServerSessions(server)
  if (server.day !== dayKey(now)) return
  for (const id of server.done) {
    const quest = isSessionId(id) && getScript(id).quest
    if (quest) completeDaily(quest, now)
  }
}

/** The Study reader finished today's reading, which finishes the `read` goal: its session is done too. */
export const readFinishedInStudy = (now = new Date()) => {
  completeSession('read', {}, now)
}
