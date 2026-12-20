/**
 * The bundled reading plans. Four plans, one chapter (or one stretch of a chapter) a day.
 * The server holds the same day-to-chapter table (`reading_plan_days`) so it can check a completion; a Jest test keeps
 * the migration and this file in sync.
 */
import { getBook } from '../constants/books'

export type PlanPassage = {
  bookId: string
  chapter: number
  verseStart?: number
  verseEnd?: number
}
export type PlanIcon = 'spark' | 'book' | 'pray' | 'heart'
export type Plan = {
  id: string
  title: string
  icon: PlanIcon
  /** Minutes of reading a day, as shown on the cards. */
  minutes: number
  blurb: string
  days: readonly PlanPassage[]
}

const chapters = (bookId: string, list: readonly number[]): PlanPassage[] =>
  list.map((chapter) => ({ bookId, chapter }))
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

export const PLANS: readonly Plan[] = [
  {
    id: 'psalms-30',
    title: 'Psalms in 30 days',
    icon: 'spark',
    minutes: 3,
    blurb: 'One psalm a day. About three minutes, no rush.',
    // The lab's order for days 1 to 9, then well-known psalms.
    days: chapters(
      'PSA',
      [
        1, 8, 16, 19, 22, 23, 24, 27, 34, 37, 40, 42, 46, 51, 63, 84, 90, 91, 95, 100, 103, 121,
        130, 133, 138, 139, 143, 145, 148, 150,
      ],
    ),
  },
  {
    id: 'luke-24',
    title: 'Gospel of Luke',
    icon: 'book',
    minutes: 5,
    blurb: 'The whole story of Jesus, a chapter a day.',
    days: chapters('LUK', upTo(24)),
  },
  {
    id: 'proverbs-7',
    title: 'Proverbs for a week',
    icon: 'pray',
    minutes: 4,
    blurb: 'A week of wisdom for ordinary days.',
    days: chapters('PRO', [1, 3, 4, 8, 15, 16, 31]),
  },
  {
    id: 'sermon-5',
    title: 'Sermon on the Mount',
    icon: 'heart',
    minutes: 6,
    blurb: 'Five days with the heart of what Jesus taught.',
    days: [
      { bookId: 'MAT', chapter: 5, verseStart: 1, verseEnd: 26 },
      { bookId: 'MAT', chapter: 5, verseStart: 27, verseEnd: 48 },
      { bookId: 'MAT', chapter: 6, verseStart: 1, verseEnd: 18 },
      { bookId: 'MAT', chapter: 6, verseStart: 19, verseEnd: 34 },
      { bookId: 'MAT', chapter: 7, verseStart: 1, verseEnd: 29 },
    ],
  },
]

export const getPlan = (id: string | null | undefined) => PLANS.find((p) => p.id === id)

/** "Psalm 23", "Matthew 5:1–26". Psalms is singular for one psalm, like Today's goal. */
export function passageLabel(p: PlanPassage): string {
  const name = getBook(p.bookId).name
  const base = `${name === 'Psalms' ? 'Psalm' : name} ${p.chapter}`
  return p.verseStart ? `${base}:${p.verseStart}–${p.verseEnd}` : base
}

/** Passage of 1-based plan day `day`, or undefined past the end. */
export const planDay = (plan: Plan, day: number): PlanPassage | undefined => plan.days[day - 1]

/** First day not yet completed, or null when the plan is finished. */
export function nextPlanDay(plan: Plan, completed: readonly number[]): number | null {
  for (let d = 1; d <= plan.days.length; d++) if (!completed.includes(d)) return d
  return null
}

/** Names short enough for "+15 seeds. Psalms day 6 is done" and "Psalms day 6 is checked off too". */
const SHORT: Record<string, string> = {
  'psalms-30': 'Psalms',
  'luke-24': 'Luke',
  'proverbs-7': 'Proverbs',
  'sermon-5': 'Sermon',
}
export const planShortName = (plan: Plan) => SHORT[plan.id] ?? plan.title

export const planSubtitle = (plan: Plan) => `${plan.days.length} days · ${plan.minutes} min a day`
