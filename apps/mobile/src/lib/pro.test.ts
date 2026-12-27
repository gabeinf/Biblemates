// Who is in, and who is on the page before the app: every answer the store can give, or not give.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import { getDevPro, GRACE_MS, refreshPro, setDevPro, SILENT_MS, usePro } from './pro'

const mockSaved = new Map<string, string>()
jest.mock('./quest-store', () => ({
  readSaved: (k: string) => mockSaved.get(k) ?? null,
  writeSaved: (k: string, v: string) => void mockSaved.set(k, v),
}))
let mockKey = true
let mockTell: (info: unknown) => void
let mockSilent: () => void
const mockAsk = jest.fn<(fresh: boolean) => Promise<unknown>>()
const mockPlays = jest.fn()
jest.mock('./purchases', () => ({
  purchasesConfigured: () => mockKey,
  playsAs: (id: string) => mockPlays(id),
  customerInfo: (fresh: boolean) => mockAsk(fresh),
  watchCustomerInfo: (tell: (info: unknown) => void, silent: () => void) => {
    mockTell = tell
    mockSilent = silent
    return () => undefined
  },
}))

const DAY = 86_400_000
const NOW = Date.parse('2027-01-10T12:00:00Z')
let n = 0
/** Another account every time: what one is told says nothing of the next. */
const player = () => `u${++n}`
const ent = (ends: number | null, isSandbox = false) => ({ expirationDateMillis: ends, isSandbox })
const info = (active: object[], ended: object[] = []) => ({
  entitlements: {
    active: { ...active },
    all: { ...active, ...Object.fromEntries(ended.map((e, i) => [`e${i}`, e])) },
  },
})
const saved = (id: string) => JSON.parse(mockSaved.get(`pro:${id}`) ?? 'null') as unknown

beforeEach(() => {
  jest.useFakeTimers({ now: NOW })
  mockSaved.clear()
  mockKey = true
  mockAsk.mockReset()
})
const start = async (id: string) => (await renderHook(() => usePro(id))).result

describe('usePro', () => {
  it('nobody known: not in, and out of reach once the store stays silent; a late answer still opens', async () => {
    const id = player()
    const pro = await start(id)
    expect(mockPlays).toHaveBeenLastCalledWith(id)
    expect(pro.current).toEqual({ open: false, store: 'asking', known: null })
    await act(async () => void jest.advanceTimersByTime(SILENT_MS))
    expect(pro.current).toMatchObject({ open: false, store: 'silent' })
    await act(async () => mockTell(info([ent(NOW + DAY)])))
    expect(pro.current).toMatchObject({ open: true, store: 'answered' })
  })

  it.each([
    ['a purchase', ent(NOW + 365 * DAY)],
    ['a sandbox one', ent(NOW + DAY, true)],
    ['a gift without an end', ent(null)],
  ])('%s opens at once, and is remembered with its end', async (_n, e) => {
    const id = player()
    const pro = await start(id)
    await act(async () => mockTell(info([])))
    expect(pro.current.open).toBe(false)
    await act(async () => mockTell(info([e])))
    expect(pro.current.open).toBe(true)
    expect(saved(id)).toEqual({ pro: true, until: e.expirationDateMillis, sandbox: e.isSandbox })
  })

  it.each([
    ['still running', NOW + DAY, true],
    ['ended a moment ago', NOW - 1, true],
    ['ended almost three days ago', NOW - GRACE_MS + 1000, true],
    ['ended three days ago', NOW - GRACE_MS, false],
    ['without an end', null, true],
  ])(
    'known, %s: in from the first frame (%s), whether the store answers or not',
    async (_n, until, open) => {
      const id = player()
      mockSaved.set(`pro:${id}`, JSON.stringify({ pro: true, until, sandbox: false }))
      const pro = await start(id)
      expect(pro.current).toMatchObject({ open, store: 'asking' })
      await act(async () => mockSilent())
      expect(pro.current).toMatchObject({ open, store: 'silent' })
    },
  )

  it('the store saying it ended goes before those three days, and says whether it was a test', async () => {
    const id = player()
    mockSaved.set(`pro:${id}`, JSON.stringify({ pro: true, until: NOW - 1, sandbox: true }))
    const pro = await start(id)
    await act(async () => mockTell(info([], [ent(NOW - 9 * DAY), ent(NOW - 1, true)])))
    expect(pro.current.open).toBe(false)
    expect(pro.current.known).toEqual({ pro: false, until: NOW - 1, sandbox: true })
  })

  it('is each account’s own, also when they take turns', async () => {
    const [a, b] = [player(), player()]
    const { result, rerender } = await renderHook(({ id }: { id: string | null }) => usePro(id), {
      initialProps: { id: a } as { id: string | null },
    })
    const tellA = mockTell
    await act(async () => mockTell(info([ent(NOW + DAY)])))
    await rerender({ id: null }) // signing out: the screen that is leaving stays as it is
    expect(result.current.open).toBe(true)
    await rerender({ id: b })
    expect(result.current).toEqual({ open: false, store: 'asking', known: null })
    await act(async () => tellA(info([ent(NOW + DAY)]))) // an answer for the one before
    expect(result.current.open).toBe(false)
    await rerender({ id: a })
    expect(result.current.open).toBe(true)
  })

  it('something odd on the phone is no answer', async () => {
    for (const odd of ['{', '7', 'null', '{"pro":"yes"}']) {
      const id = player()
      mockSaved.set(`pro:${id}`, odd)
      expect((await start(id)).current).toMatchObject({ open: false, known: null })
    }
  })

  it('"Try again" asks the store itself', async () => {
    const pro = await start(player())
    mockAsk.mockRejectedValueOnce(new Error('offline'))
    await act(() => refreshPro())
    expect(mockAsk).toHaveBeenCalledWith(true)
    expect(pro.current.store).toBe('silent')
    mockAsk.mockResolvedValueOnce(info([ent(null)]))
    await act(() => refreshPro())
    expect(pro.current.open).toBe(true)
  })

  it('a build without a key is open', async () => {
    mockKey = false
    expect((await start(player())).current.open).toBe(true)
  })

  it('in development it can be on or off, whatever is true', async () => {
    const pro = await start(player())
    await act(async () => setDevPro('on'))
    expect(pro.current.open).toBe(true)
    await act(async () => mockTell(info([])))
    expect(pro.current.open).toBe(true)
    await act(async () => setDevPro('off'))
    await act(async () => mockTell(info([ent(null)])))
    expect(pro.current.open).toBe(false)
    await act(async () => setDevPro('real'))
    expect(pro.current.open).toBe(true)
    expect(getDevPro()).toBe('real')
  })
})
