/**
 * The real-world events that finish quests. Screens call these; nothing else writes quest progress.
 */
import { haptic } from '../components/ui/haptics'
import { completeDaily, countWeekly, readChapter } from './quest-store'
import type { DailyQuestId } from './quests'
import { SESSION_FOR_QUEST } from './session-scripts'
import { completeSession } from './session-store'

/** A quest just finished: one success haptic, wherever the user is when it happens. */
const finished = (completed: boolean) => {
  if (completed) haptic.success()
  return completed
}

/**
 * A quest finished outside its session: the session is done too. It is what the server hears of, and gives the quest's seed for,
 * once a day. Nothing changes when the session itself finished the quest.
 */
const outside = (id: DailyQuestId, completed: boolean) => {
  if (completed) completeSession(SESSION_FOR_QUEST[id], {})
  return finished(completed)
}

export const questEvents = {
  /** Real. The Bible reader showed a chapter (finishes the read quest on today's). Called from app/(main)/bible.tsx, and from the Study reader once the passage counts as read. */
  chapterRead: (bookId: string, chapter: number) =>
    outside('read-luke-2', readChapter(bookId, chapter)),

  /** Real. A day question was answered. Called from useCreateReflection (guided ReflectStep and /reflect?mode=day). */
  questionAnswered: () => outside('answer-question', completeDaily('answer-question')),

  /** Real. The "Memorize a verse" guided session was finished (lib/session-events.ts). */
  verseMemorized: () => finished(completeDaily('memorize-verse')),

  /** Real. The "Practice gratitude" guided session was finished (lib/session-events.ts). */
  gratitudePracticed: () => finished(completeDaily('practice-gratitude')),

  /** Real. The Circle tab's "I prayed" was saved (the Circle quest, and the weekly prayers). Called from useCircleFire. */
  circlePrayed: () => finished(completeDaily('circle-prayed')),

  /** Real. Today's prayer for a friend was finished: it counts for the weekly prayers too (lib/session-events.ts). */
  goalPrayed: () => countWeekly('pray'),

  /** Real. The user's Circle fire was lit for the night (the weekly "Light the Circle fire"). Once per day. Called from useCircleFire. */
  circleFireLit: () => countWeekly('circle-fire'),
}
