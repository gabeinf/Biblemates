// The one queue: what shows, when, in which order, and that nothing shows twice or over something else.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import { AppState, Keyboard } from 'react-native'
import { bindMoments, getMoment, noteShown, useHold } from '../lib/moments'
import type { SharedStreak } from '../lib/shared-streak'
import { todayIso } from '../lib/study-day'

let mockPath = '/today'
const mockPush = jest.fn()
const mockRouter = { push: mockPush }
jest.mock('expo-router', () => ({ usePathname: () => mockPath, useRouter: () => mockRouter }))
const mockDisk = new Map<string, string>()
jest.mock('../lib/quest-store', () => ({
  readSaved: (k: string) => mockDisk.get(k) ?? null,
  writeSaved: (k: string, v: string) => void mockDisk.set(k, v),
}))
let mockFarmBusy = false
jest.mock('../components/pasture/store', () => ({
  busy: () => mockFarmBusy,
  useUi: (pick: () => unknown) => pick(),
}))
const mockCelebrate = jest.fn()
jest.mock('../lib/celebrations', () => ({
  showCelebration: (...a: unknown[]) => mockCelebrate(...a),
}))
let mockOnline = true
jest.mock('../lib/online', () => ({ useIsOnline: () => mockOnline }))
const mockLit = jest.fn()
jest.mock('../lib/quest-events', () => ({ questEvents: { circleFireLit: () => mockLit() } }))
const mockInvalidate = jest.fn(async (_: object) => undefined)
const mockQc = { invalidateQueries: mockInvalidate }
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => mockQc }))
type Q = { data?: SharedStreak | null; dataUpdatedAt: number; isError: boolean }
let mockQ: Q
const mockRefetch = jest.fn(async () => undefined)
jest.mock('./queries', () => ({ useSharedStreak: () => ({ ...mockQ, refetch: mockRefetch }) }))
let mockPending: { day: string }[] = []
jest.mock('./use-session-state', () => ({ useSessionState: () => ({ pending: mockPending }) }))
jest.mock('./use-today-state', () => ({ useTodayState: () => ({ pending: [] }) }))
jest.mock('./use-reading-state', () => ({ useReadingState: () => ({ outbox: [] }) }))

import { useMoments } from './use-moments'

const T = todayIso()
const YESTERDAY = todayIso(new Date(Date.now() - 86_400_000))
const person = (id: string, on: boolean) => ({ id, name: id, in: on, counts: true, rest: false })
const streak = (over: Partial<SharedStreak> = {}): SharedStreak => ({
  circle: true,
  day: T,
  n: 12,
  best: 12,
  in: 0,
  of: 2,
  people: [person('u1', false), person('u2', false)],
  full: false,
  days: {},
  last: null,
  repair: null,
  fixed: null,
  lost: null,
  repairs: 0,
  coins: 0,
  seen: {},
  ...over,
})
const meIn = { in: 1, people: [person('u1', true), person('u2', false)] }
const repair = { day: YESTERDAY, newest: YESTERDAY, count: 1, you: false }

let foreground: (s: string) => void
let hold = false
const wrapper = () =>
  renderHook(() => {
    useHold(hold)
    return useMoments('u1', true)
  })
const wait = (ms = 700) => act(async () => void jest.advanceTimersByTime(ms))
const hear = (data: SharedStreak | null) => {
  mockQ = { data, dataUpdatedAt: Date.now() + 1, isError: false }
}
/** What the route does on mount and on Continue. */
async function shown(view: Awaited<ReturnType<typeof wrapper>>, back = '/today') {
  const m = getMoment()!
  mockPath = '/together'
  await act(async () => noteShown(m))
  await view.rerender({})
  mockPath = back
  await view.rerender({})
  await wait()
  return m.k
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  mockDisk.clear()
  bindMoments(null)
  mockPath = '/today'
  mockFarmBusy = false
  mockOnline = true
  mockPending = []
  hold = false
  jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false)
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, f) => {
    foreground = f as typeof foreground
    return { remove: () => undefined } as never
  })
  hear(streak())
})
afterEach(() => void jest.useRealTimers())

describe('my first study of the day', () => {
  it('shows once back on a tab, never over the session or the reader', async () => {
    hear(streak(meIn))
    mockPath = '/session'
    const view = await wrapper()
    await wait(10_000)
    expect(mockPush).not.toHaveBeenCalled()
    mockPath = '/quests'
    await view.rerender({})
    await wait()
    expect(mockPush).toHaveBeenCalledTimes(1)
    expect(mockPush).toHaveBeenCalledWith('/together')
    expect(await shown(view, '/quests')).toBe('first')
    expect(mockPush).toHaveBeenCalledTimes(1)
  })

  it('not again on a relaunch, or on a phone whose server has it seen', async () => {
    hear(streak(meIn))
    const view = await wrapper()
    await wait()
    await shown(view)
    await view.unmount()
    bindMoments(null) // the app starts again
    await wrapper()
    await wait()
    expect(mockPush).toHaveBeenCalledTimes(1)
  })

  it('waits a moment for the server to hear of it, then goes with what is known', async () => {
    mockPending = [{ day: T }]
    await wrapper()
    await wait(1000)
    expect(mockPush).not.toHaveBeenCalled()
    await wait(3000)
    expect(getMoment()).toMatchObject({ k: 'first', guess: false, s: { in: 1 } })
  })

  it('finished offline it settles later without a second screen', async () => {
    mockPending = [{ day: T }]
    mockOnline = false
    const view = await wrapper()
    await wait()
    await shown(view)
    mockOnline = true
    mockPending = []
    hear(streak({ ...meIn, in: 2, full: true, n: 13, last: T })) // settled: I was the last one
    await view.rerender({})
    await act(async () => foreground('active'))
    await wait()
    expect(mockPush).toHaveBeenCalledTimes(1)
  })

  it('on a slow connection the day’s roll-up still comes later', async () => {
    mockPending = [{ day: T }]
    const view = await wrapper()
    await wait(4500)
    await shown(view)
    mockPending = []
    await act(async () => foreground('active'))
    hear(streak({ ...meIn, in: 2, full: true, n: 13, last: T }))
    await view.rerender({})
    await wait()
    expect(getMoment()?.k).toBe('roll')
  })

  it('offline shows at once', async () => {
    mockPending = [{ day: T }]
    mockOnline = false
    await wrapper()
    await wait()
    expect(getMoment()).toMatchObject({ k: 'first', guess: true })
  })

  it('lights the Circle’s flame, and the weekly quest with it', async () => {
    hear(streak(meIn))
    await wrapper()
    expect(mockLit).toHaveBeenCalledTimes(1)
    expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ['circleTonight'] })
  })
})

describe('on opening the app', () => {
  it('one at a time: the roll-up, then the repair, then the notification question', async () => {
    hear(streak({ last: todayIso(new Date(Date.now() - 2 * 86_400_000)), repair }))
    const view = await wrapper()
    await wait()
    expect(view.result.current.clear).toBe(false)
    expect(await shown(view)).toBe('roll')
    expect(await shown(view)).toBe('repair')
    expect(mockPush).toHaveBeenCalledTimes(2)
    expect(view.result.current.clear).toBe(true)
  })

  it('only with an answer newer than the opening: the saved copy may be mended by now', async () => {
    mockQ = { data: streak({ repair }), dataUpdatedAt: 1, isError: false }
    const view = await wrapper()
    await wait(5000)
    expect(mockPush).not.toHaveBeenCalled()
    hear(streak({ fixed: { day: YESTERDAY, me: false, name: 'Rachel' } }))
    await view.rerender({})
    await wait()
    expect(getMoment()?.k).toBe('mended')
  })

  it('a day completed while the app is open waits for the next opening', async () => {
    const view = await wrapper()
    await wait()
    hear(streak({ last: T, n: 13, full: true }))
    await view.rerender({})
    await wait(5000)
    expect(mockPush).not.toHaveBeenCalled()
    await act(async () => foreground('active'))
    hear(streak({ last: T, n: 13, full: true }))
    await view.rerender({})
    await wait()
    expect(getMoment()?.k).toBe('roll')
  })

  it.each([
    ['a sheet', () => (hold = true), () => (hold = false)],
    [
      'the farm’s own scene',
      () => {
        mockPath = '/pasture'
        mockFarmBusy = true
      },
      () => (mockFarmBusy = false),
    ],
  ])('waits for %s', async (_n, on, off) => {
    on()
    hear(streak({ repair }))
    const view = await wrapper()
    await wait(20_000)
    expect(mockPush).not.toHaveBeenCalled()
    off()
    await view.rerender({})
    await wait(3000)
    expect(mockPush).toHaveBeenCalledTimes(1)
  })

  it('going to the background and back while a moment is up opens nothing on top, and nothing after', async () => {
    hear(streak({ repair }))
    const view = await wrapper()
    await wait()
    const m = getMoment()!
    mockPath = '/together'
    await act(async () => noteShown(m))
    await view.rerender({})
    await act(async () => foreground('background'))
    await act(async () => foreground('active'))
    hear(streak({ repair }))
    await view.rerender({})
    await wait(10_000)
    expect(mockPush).toHaveBeenCalledTimes(1)
    mockPath = '/today'
    await view.rerender({})
    await wait()
    expect(mockPush).toHaveBeenCalledTimes(1)
    expect(view.result.current.clear).toBe(true)
  })

  it('the notification question waits for each new look at a tab', async () => {
    const view = await wrapper()
    await wait()
    expect(view.result.current.clear).toBe(true)
    mockPath = '/session'
    await view.rerender({})
    expect(view.result.current.clear).toBe(false)
    hear(streak(meIn))
    mockPath = '/today'
    await view.rerender({})
    expect(view.result.current.clear).toBe(false) // the moment comes first
    await wait()
    expect(getMoment()?.k).toBe('first')
  })

  it('waits for typing to end', async () => {
    const typing = jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true)
    hear(streak({ repair }))
    await wrapper()
    await wait(9000)
    expect(mockPush).not.toHaveBeenCalled()
    typing.mockReturnValue(false)
    await wait(2100)
    expect(mockPush).toHaveBeenCalledTimes(1)
  })

  it('the finished study comes between, and never on top', async () => {
    hear(streak(meIn))
    const view = await wrapper()
    await act(async () => view.result.current.onMilestone())
    await wait()
    expect(mockCelebrate).not.toHaveBeenCalled() // my day first
    await shown(view)
    expect(mockCelebrate).toHaveBeenCalledTimes(1)
  })

  it('offline or refused, the notification question does not wait for ever', async () => {
    mockQ = { data: streak({ repair }), dataUpdatedAt: 1, isError: true }
    const view = await wrapper()
    await wait()
    expect(view.result.current.clear).toBe(true)
    expect(mockPush).not.toHaveBeenCalled()
  })
})

it('a server without the shared streak: no moments, and the finished study shows as before', async () => {
  hear(null)
  mockPending = [{ day: T }]
  const view = await wrapper()
  await wait(10_000)
  expect(mockPush).not.toHaveBeenCalled()
  expect(view.result.current.clear).toBe(true)
  view.result.current.onMilestone()
  expect(mockCelebrate).toHaveBeenCalledWith(mockRouter, 'study')
})
