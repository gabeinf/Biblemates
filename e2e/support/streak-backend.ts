// Fakes streak_open and repair_streak: one circle's streak as the server tells it to me. The rules themselves are in
// supabase/tests/database/shared_streak.test.sql; here a study puts me in, and a repair mends the one missed day.
import type { FakePerson } from './circle-backend'

type Day = 'complete' | 'repaired' | 'missed'
type Data = {
  circle: boolean
  n: number
  best: number
  people: FakePerson[]
  days: Record<string, Day>
  last: string | null
  repair: { day: string; newest: string; count: number; you: boolean } | null
  fixed: { day: string; me: boolean; name: string } | null
  lost: string | null
  coins: number
}
export type StreakBackend = {
  data: Data
  repairs: number
  seen: Record<string, string | null>
  answer: () => object
  see: (s: Record<string, string | null>) => void
  mend: (by?: string) => void
}

export const day = (ago: number) => {
  const d = new Date()
  d.setDate(d.getDate() - ago)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const me = '00000000-0000-4000-8000-000000000001'

/** `friends`: who of them is in today. A streak of 12, seen up to yesterday. */
export function fakeStreak(friends: boolean[], over: Partial<Data> = {}): StreakBackend {
  const names = ['Caleb Stone', 'Rachel', 'Gideon', 'Naomi', 'Ezra']
  const days = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [day(i + 1), 'complete']))
  const db: StreakBackend = {
    data: {
      circle: friends.length > 0,
      n: 12,
      best: 31,
      people: [
        { id: me, name: 'Ruth Miller', in: false, counts: true, rest: false },
        ...friends.map((on, i) => ({
          id: `00000000-0000-4000-8000-00000000000${i + 2}`,
          name: names[i],
          in: on,
          counts: true,
          rest: false,
        })),
      ],
      days: days as Record<string, Day>,
      last: day(1),
      repair: null,
      fixed: null,
      lost: null,
      coins: 0,
      ...over,
    },
    repairs: 0,
    seen: { roll: day(1) },
    answer: () => ({
      ...db.data,
      day: day(0),
      in: db.data.people.filter((p) => p.in).length,
      of: db.data.people.filter((p) => p.in || p.counts).length,
      full: db.data.days[day(0)] === 'complete',
      repairs: db.repairs,
      seen: db.seen,
    }),
    see: (s) => {
      for (const [k, v] of Object.entries(s)) if (v && v > (db.seen[k] ?? '')) db.seen[k] = v
    },
    mend: (by) => {
      const d = db.data
      if (!d.repair) return
      d.days[d.repair.day] = 'repaired'
      d.fixed = { day: d.repair.day, me: !by, name: by ?? 'Ruth Miller' }
      d.repair = null
    },
  }
  return db
}
/** The same, for a circle as a word (crowd in circle-backend.ts). One person is someone with no circle, or alone in one. */
export const streakOf = (people: FakePerson[], over: Partial<Data> = {}) =>
  fakeStreak([], { circle: people.length > 1, people, ...over })
export const missedYesterday = (you = false): Partial<Data> => ({
  days: { [day(1)]: 'missed', [day(2)]: 'complete', [day(3)]: 'complete', [day(4)]: 'repaired' },
  last: day(2),
  repair: { day: day(1), newest: day(1), count: 1, you },
})

/** I studied: my flame burns, and with everyone in the day counts. */
export function study(db: StreakBackend | null) {
  if (!db || db.data.people[0].in) return
  Object.assign(db.data.people[0], { in: true, counts: true, rest: false })
  if (!db.data.people.every((p) => p.in || !p.counts)) return
  db.data.days[day(0)] = 'complete'
  if (!db.data.repair) Object.assign(db.data, { n: db.data.n + 1, last: day(0) })
}
