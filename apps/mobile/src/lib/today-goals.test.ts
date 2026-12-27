import { describe, expect, it } from '@jest/globals'
import {
  ARC_LENGTH,
  PATH,
  WEATHER,
  arcPoint,
  chooseWeather,
  completeGoal,
  markDone,
  emptyToday,
  goalMoodPlay,
  goalsFor,
  goalsLeftCopy,
  mergeServer,
  parseToday,
  readCompletes,
  rollbackGoal,
  rolloverToday,
  settleGoal,
  settleWeather,
  stepFor,
  weatherMoodPlay,
} from './today-goals'

const mon = new Date(2026, 11, 14, 9)
const tue = new Date(2026, 11, 15, 9)

describe('path table', () => {
  // The marker, period label and message per goals done (docs/today-reference/SPEC.md "States and copy").
  it.each([
    [0, 0, 'Good morning', 'Read, pray, love. Three small steps today.'],
    [1, 0.2, 'Midday', 'Morning Word is in. He goes ahead of you.'],
    [2, 0.5, 'Afternoon', 'Halfway. The sun is high and you are not alone.'],
    [3, 0.8, 'Evening rest', 'You reached the evening. A star is waiting for you.'],
  ])('n = %i: marker %f, %s', (n, t, period, message) => {
    expect(PATH[stepFor(n, 3)]).toEqual({ t, period, message })
  })

  it('reaches the end after the last goal when there are fewer than three', () => {
    expect([0, 1, 2].map((n) => stepFor(n, 2))).toEqual([0, 1, 3])
    expect([0, 1].map((n) => stepFor(n, 1))).toEqual([0, 3])
    expect(stepFor(0, 0)).toBe(0)
  })

  it('keeps every message short enough for one line in the 20 px bar', () => {
    // 239 reference px wide at 9 px Rubik is about 52 characters; the audit measures the real width.
    for (const m of [...PATH.map((p) => p.message), ...WEATHER.map((w) => w.message)])
      expect(m.length).toBeLessThanOrEqual(52)
  })
})

describe('goals-left copy', () => {
  it.each([
    [3, 0, '3 goals left for today!'],
    [3, 1, '2 goals left for today!'],
    [3, 2, '1 goal left for today!'],
    [3, 3, 'All done for today!'],
    [2, 1, '1 goal left for today!'],
    [1, 1, 'All done for today!'],
  ])('%i goals, %i done', (total, done, copy) => {
    expect(goalsLeftCopy(total, done)).toBe(copy)
  })
})

describe('goalsFor', () => {
  it('builds the read goal from the study day, calling Psalms "Psalm"', () => {
    const [read, pray, love] = goalsFor({ book_id: 'PSA', chapter: 23, read_minutes: 3 })
    expect(read).toMatchObject({
      key: 'read',
      title: 'Read Psalm 23',
      tag: 'Morning · 3 min',
      icon: 'book',
    })
    expect(pray).toMatchObject({ key: 'pray', title: 'Pray for a friend', tag: 'Midday · 1 min' })
    expect(love).toMatchObject({
      key: 'love',
      title: 'Show love to someone',
      tag: 'Evening · anything counts',
    })
  })
  it('uses the study reading minutes and book name', () => {
    expect(goalsFor({ book_id: 'JHN', chapter: 3, read_minutes: 5 })[0]).toMatchObject({
      title: 'Read John 3',
      tag: 'Morning · 5 min',
    })
  })
  it('takes the words of the schedule, and nothing else', () => {
    const own = goalsFor(null)
    const [pray, love] = goalsFor(null, { pray: { title: 'Pray for a neighbor', tag: 'Noon' } })
    expect(pray).toEqual({ ...own[0], title: 'Pray for a neighbor', tag: 'Noon' })
    expect(love).toEqual(own[1])
  })
  it('leaves the read goal out without a study day or with an unknown book', () => {
    expect(goalsFor(null).map((g) => g.key)).toEqual(['pray', 'love'])
    expect(goalsFor({ book_id: 'XXX', chapter: 1, read_minutes: 3 }).map((g) => g.key)).toEqual([
      'pray',
      'love',
    ])
  })
})

describe('completion', () => {
  it('is one-way and idempotent: the second completion changes nothing', () => {
    const a = completeGoal(emptyToday(mon), 'pray', mon)
    expect(a.completed).toBe(true)
    expect(a.state.done).toEqual(['pray'])
    expect(a.state.pending).toEqual([{ day: '2026-12-14', key: 'pray' }])
    const b = completeGoal(a.state, 'pray', mon)
    expect(b.completed).toBe(false)
    expect(b.state).toBe(a.state)
  })

  it('settles a sent completion and keeps it done', () => {
    const a = completeGoal(emptyToday(mon), 'read', mon).state
    const s = settleGoal(a, { day: '2026-12-14', key: 'read' })
    expect(s.pending).toEqual([])
    expect(s.done).toEqual(['read'])
  })

  it('rolls back a refused completion', () => {
    const a = completeGoal(emptyToday(mon), 'read', mon).state
    const r = rollbackGoal(a, { day: '2026-12-14', key: 'read' })
    expect(r.done).toEqual([])
    expect(r.pending).toEqual([])
  })

  it('does not undo today when an older day is refused', () => {
    const a = completeGoal(emptyToday(mon), 'read', mon).state
    const b = completeGoal(a, 'read', tue).state // new day: the same key is a fresh completion
    expect(b.done).toEqual(['read'])
    const r = rollbackGoal(b, { day: '2026-12-14', key: 'read' })
    expect(r.done).toEqual(['read'])
    expect(r.pending).toEqual([{ day: '2026-12-15', key: 'read' }])
  })
})

describe('day reset', () => {
  it('clears done goals, weather and read target at midnight but keeps unsent work with its own day', () => {
    let s = completeGoal(emptyToday(mon), 'pray', mon).state
    s = { ...s, readTarget: { book_id: 'JHN', chapter: 1 } }
    s = chooseWeather(s, 3, mon)
    const next = rolloverToday(s, tue)
    expect(next).toMatchObject({ day: '2026-12-15', done: [], weather: null, readTarget: null })
    expect(next.pending).toEqual([{ day: '2026-12-14', key: 'pray' }])
    expect(next.pendingWeather).toEqual({ day: '2026-12-14', weather: 3 })
    expect(rolloverToday(next, tue)).toBe(next)
  })

  it('a completion at the start of a new day is recorded for the new day', () => {
    const s = completeGoal(completeGoal(emptyToday(mon), 'pray', mon).state, 'pray', tue)
    expect(s.completed).toBe(true)
    expect(s.state.pending.map((p) => p.day)).toEqual(['2026-12-14', '2026-12-15'])
  })
})

describe('heart weather', () => {
  it('saves the pick per day and ignores values out of range', () => {
    const s = chooseWeather(emptyToday(mon), 3, mon)
    expect(s.weather).toBe(3)
    expect(s.pendingWeather).toEqual({ day: '2026-12-14', weather: 3 })
    expect(chooseWeather(s, 9, mon)).toEqual(s)
    expect(chooseWeather(s, 1.5, mon)).toEqual(s)
  })
  it('settles only the same pick', () => {
    const s = chooseWeather(emptyToday(mon), 3, mon)
    expect(settleWeather(s, { day: '2026-12-14', weather: 2 })).toBe(s)
    expect(settleWeather(s, { day: '2026-12-14', weather: 3 }).pendingWeather).toBeNull()
  })
  it('maps every weather to a sheep reaction that ends on idle', () => {
    expect(WEATHER.map((w) => w.mood)).toEqual([
      'happy',
      'idle',
      'thinking',
      'encouraging',
      'encouraging',
    ])
    expect(weatherMoodPlay(2)).toEqual([{ mood: 'thinking', ms: 2600 }])
  })
})

describe('server merge', () => {
  it('adds goals the server has and restores the weather', () => {
    const s = mergeServer(emptyToday(mon), { day: '2026-12-14', done: ['love', 'nap'], weather: 4 })
    expect(s.done).toEqual(['love'])
    expect(s.weather).toBe(4)
  })
  it('keeps an unsent weather pick over the older server value', () => {
    const picked = chooseWeather(emptyToday(mon), 1, mon)
    expect(mergeServer(picked, { day: '2026-12-14', done: [], weather: 4 }).weather).toBe(1)
  })
  it('ignores rows for another day', () => {
    const s = emptyToday(mon)
    expect(mergeServer(s, { day: '2026-12-13', done: ['love'], weather: 4 })).toBe(s)
  })
})

describe('reading event', () => {
  it('finishes the read goal only for today’s reading', () => {
    const s = { ...emptyToday(mon), readTarget: { book_id: 'PSA', chapter: 23 } }
    expect(readCompletes(s, 'PSA', 23)).toBe(true)
    expect(readCompletes(s, 'PSA', 24)).toBe(false)
    expect(readCompletes(emptyToday(mon), 'PSA', 23)).toBe(false)
  })
})

describe('sheep moods', () => {
  it('jumps, then settles by progress; the third goal celebrates', () => {
    expect(goalMoodPlay(1).map((m) => m.mood)).toEqual(['jump', 'happy'])
    expect(goalMoodPlay(2).map((m) => m.mood)).toEqual(['jump', 'encouraging'])
    expect(goalMoodPlay(3).map((m) => m.mood)).toEqual(['celebrate'])
    expect(goalMoodPlay(1)[0].ms).toBe(2300)
  })
})

describe('persistence', () => {
  it('round-trips and rejects junk', () => {
    const s = chooseWeather(completeGoal(emptyToday(mon), 'love', mon).state, 2, mon)
    expect(parseToday(JSON.stringify(s), mon)).toEqual(s)
    expect(parseToday('not json', mon)).toEqual(emptyToday(mon))
    expect(parseToday(JSON.stringify({ done: ['nap', 'pray'], weather: 12 }), mon)).toMatchObject({
      done: ['pray'],
      weather: null,
    })
  })
  it('applies the day reset when an old day is loaded', () => {
    const old = JSON.stringify(completeGoal(emptyToday(mon), 'love', mon).state)
    expect(parseToday(old, tue)).toMatchObject({ day: '2026-12-15', done: [] })
  })
})

describe('arc geometry', () => {
  it('places the marker at the card coordinates of the reference', () => {
    expect(arcPoint(0)).toEqual([22, 20])
    expect(arcPoint(1)).toEqual([253, 20])
    const [x, y] = arcPoint(0.5)
    expect(x).toBeCloseTo(137.5)
    expect(y).toBeCloseTo(39)
    expect(ARC_LENGTH).toBeGreaterThan(231)
    expect(ARC_LENGTH).toBeLessThan(250)
  })
})

describe('markDone', () => {
  const day = new Date(2026, 11, 21, 9)
  it('checks a goal off without queueing anything for the server', () => {
    const s = markDone(emptyToday(day), 'read', day)
    expect(s.done).toEqual(['read'])
    expect(s.pending).toEqual([])
  })

  it('is idempotent and leaves the other goals alone', () => {
    const once = markDone(emptyToday(day), 'read', day)
    expect(markDone(once, 'read', day)).toBe(once)
    expect(markDone(once, 'pray', day).done).toEqual(['read', 'pray'])
  })
})
