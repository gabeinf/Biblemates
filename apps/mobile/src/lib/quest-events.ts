/**
 * The real-world events that finish quests. Screens call these; nothing else writes quest progress.
 */
import { haptic } from '../components/ui/haptics'
import { completeDaily, lightFireNight, readChapter } from './quest-store'

/** A quest just finished: one success haptic, wherever the user is when it happens. */
const finished = (completed: boolean) => {
  if (completed) haptic.success()
  return completed
}

export const questEvents = {
  /** Real. The Bible reader showed a chapter (finishes "Read Luke 2" on LUK 2). Called from app/(main)/bible.tsx, and from the Study reader on "Done reading". */
  chapterRead: (bookId: string, chapter: number) => finished(readChapter(bookId, chapter)),

  /** Real. A day question was answered. Called from useCreateReflection (guided ReflectStep and /reflect?mode=day). */
  questionAnswered: () => finished(completeDaily('answer-question')),

  /** Real. The "Memorize a verse" guided session was finished (lib/session-events.ts). */
  verseMemorized: () => finished(completeDaily('memorize-verse')),

  /** Real. The "Practice gratitude" guided session was finished (lib/session-events.ts). */
  gratitudePracticed: () => finished(completeDaily('practice-gratitude')),

  /** Real. The Circle tab's "I prayed" was saved (the 5th daily quest, and the weekly "Pray 3 times"). Called from useCircleFire. */
  circlePrayed: () => finished(completeDaily('circle-prayed')),

  /** Real. The user's Circle fire was lit for the night (the weekly "Light the Circle fire"). Once per day. Called from useCircleFire. */
  circleFireLit: () => lightFireNight(),
}
