/**
 * What finishing a session means for the rest of the app. The Session screen calls `finishGuided`; nothing else
 * finishes a session except the Study reader finishing today's reading (`readFinishedInStudy`), so the two stay in step.
 * Every effect is idempotent underneath, so a session finished twice (or from two places) changes nothing the second time.
 */
import * as clock from './clock'
import { applyServerSessions, completeSession, finishLate } from './session-store'
import { questEvents } from './quest-events'
import { completeDaily, getDaily } from './quest-store'
import { dayKey } from './quests'
import { finishReading } from './reading-store'
import { completeTodayGoal } from './today-store'
import { track } from './analytics'
import { getScript, isSessionId, type Ctx, type Passage, type SessionId } from './session-scripts'
import type { Plan } from './plans'

export type FinishInfo = {
  completed: boolean
  first: boolean
  /** The Study plan day this finished, if any: "Psalms day 6 is checked off too". */
  plan: { plan: Plan; day: number } | null
}

const NONE: FinishInfo = {
  completed: false,
  first: false,
  plan: null,
}

export function finishGuided(
  id: SessionId,
  ctx: Ctx,
  passage: Passage,
  now = clock.now(),
  startedOn = dayKey(now),
): FinishInfo {
  const script = getScript(id)
  if (script.quest && startedOn !== dayKey(now)) {
    // Begun before midnight: it was that day's quest, and today's is still to do.
    finishLate(id, ctx, startedOn)
    return { ...NONE, completed: true }
  }
  const r = completeSession(id, ctx, now)
  if (!r.completed) {
    if (id === 'read') finishReading(passage.book, passage.chapter, now) // once a day, but it may have been another chapter
    return NONE
  }
  let info: FinishInfo = { ...NONE, completed: true, first: r.first }
  if (script.goal) completeTodayGoal(script.goal, now)
  if (script.goal === 'pray') questEvents.goalPrayed()
  switch (script.quest) {
    case 'read-luke-2': {
      const { book, chapter } = getDaily(now).passage
      questEvents.chapterRead(book, chapter)
      break
    }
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
    // Same as finishing it in the Study reader: finishes the plan day if this is it, counts toward "Read the Word".
    const read = finishReading(passage.book, passage.chapter, now)
    questEvents.chapterRead(passage.book, passage.chapter)
    info = { ...info, plan: read.finished }
  }
  track('session_completed', { session: id })
  return info
}

/**
 * What the server has for today. A session finished on another phone (or before a reinstall) finished its quest too: without this
 * the card stayed open, and playing it again could not close it, since a session counts once a day.
 */
export function heardSessions(server: Parameters<typeof applyServerSessions>[0], now = clock.now()) {
  applyServerSessions(server)
  if (server.day !== dayKey(now)) return
  for (const id of server.done) {
    const quest = isSessionId(id) && getScript(id).quest
    if (quest) completeDaily(quest, now)
  }
}

/** The Study reader finished today's reading, which finishes the `read` goal: its session is done too. */
export const readFinishedInStudy = (now = clock.now()) => {
  completeSession('read', {}, now)
}
