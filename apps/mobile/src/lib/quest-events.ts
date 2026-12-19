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
  /** Real. The Bible reader showed a chapter (finishes "Read Luke 2" on LUK 2). Called from app/(main)/bible.tsx. */
  chapterRead: (bookId: string, chapter: number) => finished(readChapter(bookId, chapter)),

  /** Real. A day question was answered. Called from useCreateReflection (guided ReflectStep and /reflect?mode=day). */
  questionAnswered: () => finished(completeDaily('answer-question')),

  /** STUB. TODO(quests): call when a verse is memorized. There is no memorize-verse screen yet. */
  stubVerseMemorized: () => finished(completeDaily('memorize-verse')),

  /** STUB. TODO(quests): call when a gratitude practice is finished. There is no gratitude screen yet. */
  stubGratitudePracticed: () => finished(completeDaily('practice-gratitude')),

  /** STUB. TODO(quests): call from the Circle tab's "I prayed" button (screenshot 10). It is the 5th daily quest. */
  stubCirclePrayed: () => finished(completeDaily('circle-prayed')),

  /** STUB. TODO(quests): call when the Circle fire is lit for the night. There is no Circle fire yet. */
  stubCircleFireLit: () => lightFireNight(),
}
