/**
 * The real-world events that finish Today goals. Screens call these; nothing else finishes a goal except a tap on a
 * self-reported goal card (Today screen).
 */
import { haptic } from '../components/ui/haptics'
import { readFinishedInStudy } from './session-events'
import { chapterRead } from './today-store'

export const todayEvents = {
  /** Real. The Bible reader showed a chapter (finishes "Read …" when it is today's study reading). Called from app/(main)/bible.tsx, and from the Study reader once the passage counts as read. */
  chapterRead: (bookId: string, chapter: number) => {
    const completed = chapterRead(bookId, chapter)
    if (completed) {
      haptic.success()
      readFinishedInStudy() // the Read goal is the Read guided session too
    }
    return completed
  },
}
