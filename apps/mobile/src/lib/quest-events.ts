/**
 * The real-world events that finish quests. Screens call these; nothing else writes quest progress.
 * Events whose source screen does not exist yet are STUBS: named, exported, and not called from anywhere
 * until that screen is built. Each carries a TODO naming the call site.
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

  /** STUB. TODO(quests): call when a verse is memorized. There is no memorize-verse screen yet. */
  stubVerseMemorized: () => finished(completeDaily('memorize-verse')),

  /** STUB. TODO(quests): call when a gratitude practice is finished. There is no gratitude screen yet. */
  stubGratitudePracticed: () => finished(completeDaily('practice-gratitude')),

  /** Real. The Circle tab's "I prayed" was saved (the 5th daily quest, and the weekly "Pray 3 times"). Called from useCircleFire. */
  circlePrayed: () => finished(completeDaily('circle-prayed')),

  /** Real. The user's Circle fire was lit for the night (the weekly "Light the Circle fire"). Once per day. Called from useCircleFire. */
  circleFireLit: () => lightFireNight(),
}
