import { useEffect } from 'react'
import { now as clockNow } from '../lib/clock'
import { isDayDone, currentDay } from '../lib/study-day'
import { readToday } from '../lib/reading-state'
import type { CircleStudy } from '../types/db'
import { useCompletions, useMarkDayComplete } from './queries'
import { useReadingView } from './use-reading-state'

const RETRY_MS = 30_000

/**
 * Mounted once in the signed-in area. Whoever has read today's chapter of the circle's study, in the reader or in the Read
 * session, has done that day: the reminder, the circle's news and the finished study all count by it. It looks at what was
 * read, not at the moment of reading, so a day read without a connection is sent once there is one, and only once.
 */
export function useStudyDay(userId: string | null, cs: CircleStudy | null | undefined) {
  const view = useReadingView()
  const done = useCompletions(cs?.id).data
  const { mutate } = useMarkDayComplete(cs?.id ?? '')
  const day = cs ? currentDay(cs) : undefined
  const due =
    userId &&
    day &&
    done &&
    !isDayDone(done, userId, day.day_number) &&
    readToday(view, day.book_id, day.chapter, clockNow())
      ? day.day_number
      : null
  useEffect(() => {
    if (due === null) return
    mutate(due)
    const t = setInterval(() => mutate(due), RETRY_MS)
    return () => clearInterval(t)
  }, [due, mutate])
}
