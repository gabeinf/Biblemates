import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { currentDayNumber, isOver, startsLine, studyNow, todayIso } from '../lib/study-day'
import type { CircleStudy } from '../types/db'
import { getActiveCircleStudy, listStudies } from './study'

type Row = Omit<CircleStudy, 'study'> & { created_at: number; study: object }
let mockRows: Row[]
const mockKeep = jest.fn<() => Promise<{ data: boolean | null; error: object | null }>>()
jest.mock('../lib/supabase', () => ({
  supabase: {
    // the two filters the service uses, over the newest row first
    from: () => {
      let rows = [...mockRows].sort((a, b) => b.created_at - a.created_at)
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        limit: () => q,
        lte: (_: string, day: string) => {
          rows = rows.filter((r) => r.started_on <= day)
          return q
        },
        get data() {
          return rows
        },
        error: null,
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      }
      return q
    },
    rpc: () => mockKeep(),
  },
}))

const day = (n: number) => {
  const d = new Date()
  return todayIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}
let at = 0
const row = (title: string, startsIn: number, over: object = {}): Row => ({
  id: title,
  circle_id: 'c1',
  study_id: title,
  started_on: day(startsIn),
  status: 'active',
  created_at: ++at,
  study: { title, total_days: 7, days: [{ day_number: 2 }, { day_number: 1 }] },
  ...over,
})
const read = async () => (await getActiveCircleStudy('c1'))!

beforeEach(() => {
  mockKeep.mockReset().mockResolvedValue({ data: false, error: null })
})
afterEach(() => void jest.useRealTimers())

describe('the study a circle reads', () => {
  it('is the newest that has begun; one that begins tomorrow waits beside it', async () => {
    mockRows = [row('Fear', -6, { status: 'completed' }), row('Rest', 1)]
    const cs = await read()
    expect(cs.study.title).toBe('Fear')
    expect(currentDayNumber(cs)).toBe(7)
    expect(cs.study.days.map((d) => d.day_number)).toEqual([1, 2])
    expect(startsLine(cs.next!)).toBe('Rest starts tomorrow.')
    // a phone that was not asked again over midnight changes over all the same
    expect(studyNow(cs, day(0))).toBe(cs)
    expect(studyNow(cs, day(1))).toBe(cs.next)
    expect(currentDayNumber(cs.next!, day(1))).toBe(1)
  })

  it('is the only one there is, also before its date (the server’s clock may be ahead)', async () => {
    mockRows = [row('Fear', 1)]
    const cs = await read()
    expect([cs.study.title, cs.next, currentDayNumber(cs)]).toEqual(['Fear', undefined, 1])
  })

  it('is over on its last day, or when everyone finished; not when it was only replaced', async () => {
    mockRows = [row('Fear', -5)]
    expect(isOver(await read())).toBe(false)
    mockRows = [row('Fear', -6)]
    expect(isOver(await read())).toBe(true)
    mockRows = [row('Fear', -5, { status: 'completed' })]
    expect(isOver(await read())).toBe(true)
    mockRows = [row('Fear', -2, { status: 'completed' }), row('Rest', 1)]
    expect(isOver(await read())).toBe(false)
  })

  it('names the day when it is further away than tomorrow', () => {
    const next = { started_on: '2027-03-10', study: { title: 'Rest' } } as CircleStudy
    expect(startsLine(next, '2027-03-08')).toBe('Rest starts on Wednesday.')
    expect(startsLine(next, '2027-03-10')).toBe('Rest starts today.')
  })
})

describe('when nobody chose', () => {
  it('asks the server from the second day after the last one, not before, and reads what began', async () => {
    mockRows = [row('Fear', -7)] // the day after the last
    await read()
    expect(mockKeep).not.toHaveBeenCalled()
    mockRows = [row('Fear', -8)]
    mockKeep.mockImplementation(async () => {
      mockRows.push(row('Abide', 0))
      return { data: true, error: null }
    })
    expect((await read()).study.title).toBe('Abide')
    await read()
    expect(mockKeep).toHaveBeenCalledTimes(1)
  })

  it('after a week away too, and for a circle that has no study at all', async () => {
    for (const rows of [[row('Fear', -20)], []]) {
      mockRows = rows
      mockKeep.mockImplementation(async () => {
        mockRows.push(row('Abide', 0))
        return { data: true, error: null }
      })
      const cs = await read()
      expect([cs.study.title, currentDayNumber(cs)]).toEqual(['Abide', 1])
    }
  })

  it('keeps the last day when the server lacks the function or does not answer', async () => {
    mockRows = [row('Fear', -20)]
    mockKeep.mockResolvedValue({ data: null, error: { code: 'PGRST202' } })
    const cs = await read()
    expect([cs.study.title, currentDayNumber(cs)]).toEqual(['Fear', 7])
  })
})

describe('the studies to pick from', () => {
  const titles = async (...rows: object[]) => {
    mockRows = rows as Row[]
    return (await listStudies()).map((s) => s.title)
  }
  it('go by their position, without one that was taken back while my circle is on it', async () => {
    expect(
      await titles(
        { title: 'Abide', status: 'published', position: 2, created_at: 3 },
        { title: 'Gone', status: 'draft', position: 1, created_at: 2 },
        { title: 'Rest', status: 'published', position: 1, created_at: 1 },
      ),
    ).toEqual(['Rest', 'Abide'])
  })
  it('on a server from before both are as they came', async () => {
    expect(
      await titles({ title: 'Abide', created_at: 2 }, { title: 'Rest', created_at: 1 }),
    ).toEqual(['Abide', 'Rest'])
  })
})
