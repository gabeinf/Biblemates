import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import {
  addReading,
  bindMinutes,
  giftBrought,
  readerMoved,
  sendMinutes,
  useReadingGift,
} from './reading-minutes'

const mockDisk = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockDisk.get(k) ?? null,
  setItem: (k: string, v: string) => void mockDisk.set(k, v),
}))

const NOON = new Date(2026, 11, 24, 12).getTime()
const S = 1000
type Sent = [string, [number, number][]]
let sent: Sent[]
const ok = async (day: string, spans: [number, number][]) => (sent.push([day, spans]), 1)
const down = async () => {
  throw new Error('Network request failed')
}
/** Reads for `n` ticks of 30 seconds from `from`, in use all along. */
const read = (from: number, n: number) => {
  for (let i = 1; i <= n; i++) {
    const now = from + i * 30 * S
    readerMoved(now)
    addReading(now - 30 * S, now)
  }
  jest.setSystemTime(from + n * 30 * S)
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOON })
  mockDisk.clear()
  sent = []
  bindMinutes(null)
  bindMinutes('u1')
  readerMoved(-Infinity)
})

describe('time in the reader', () => {
  it('is sent tick by tick, in seconds before now, and forgotten once the server has it', async () => {
    read(NOON, 1)
    expect(await sendMinutes(ok)).toBe(1)
    expect(sent).toEqual([['2026-12-24', [[30, 0]]]])
    expect(await sendMinutes(ok)).toBe(0)
    expect(sent).toHaveLength(1)
  })

  it('stops two minutes after the last touch, scroll or page', async () => {
    readerMoved(NOON)
    addReading(NOON + 100 * S, NOON + 130 * S)
    addReading(NOON + 130 * S, NOON + 160 * S)
    jest.setSystemTime(NOON + 160 * S)
    await sendMinutes(ok)
    expect(sent).toEqual([['2026-12-24', [[60, 40]]]])
  })

  it('counts 40 seconds at most for one tick: the phone may have slept', async () => {
    readerMoved(NOON)
    addReading(NOON - 3600 * S, NOON)
    await sendMinutes(ok)
    expect(sent).toEqual([['2026-12-24', [[40, 0]]]])
  })

  it('counts nothing for nobody, and nothing under a second', async () => {
    readerMoved(NOON)
    addReading(NOON - 500, NOON)
    bindMinutes(null)
    addReading(NOON - 30 * S, NOON)
    bindMinutes('u1')
    await sendMinutes(ok)
    expect(sent).toEqual([])
  })
})

describe('without a connection', () => {
  it('is kept over a relaunch, by local day, and sent as whole stretches, oldest day first', async () => {
    read(new Date(2026, 11, 23, 20).getTime(), 4)
    read(NOON, 2)
    read(NOON + 600 * S, 2)
    expect(await sendMinutes(down)).toBe(0)
    bindMinutes('u2') // another player on this phone has none of it
    await sendMinutes(ok)
    expect(sent).toEqual([])
    bindMinutes('u1')
    expect(await sendMinutes(ok)).toBe(2)
    expect(sent).toEqual([
      ['2026-12-23', [[16 * 3600 + 660, 16 * 3600 + 540]]],
      [
        '2026-12-24',
        [
          [660, 600],
          [60, 0],
        ],
      ],
    ])
  })

  it('a tick that comes in while sending waits for the next time', async () => {
    read(NOON, 1)
    await sendMinutes(async (day, spans) => {
      read(NOON + 30 * S, 1)
      expect(await sendMinutes(ok)).toBe(0) // one at a time
      return ok(day, spans)
    })
    await sendMinutes(ok)
    expect(sent.map(([, s]) => s)).toEqual([[[30, 0]], [[30, 0]]])
  })

  it('lets go of what the server refuses for good, and still sends the rest', async () => {
    read(new Date(2026, 11, 10, 20).getTime(), 1)
    read(NOON, 1)
    const send = async (day: string, spans: [number, number][]) => {
      if (day === '2026-12-10') throw new Error('bad day')
      return ok(day, spans)
    }
    expect(await sendMinutes(send)).toBe(1)
    await sendMinutes(ok)
    expect(sent).toHaveLength(1)
  })

  it('keeps two hours a day and no more, and survives a broken copy', async () => {
    read(NOON, 300)
    await sendMinutes(ok)
    expect(sent[0][1]).toEqual([[9000, 1800]])
    bindMinutes(null)
    mockDisk.set('minutes:v1:u1', '{"2026-12-24": [[1], "x"], "2026-12-23": 5')
    bindMinutes('u1')
    expect(await sendMinutes(ok)).toBe(0)
  })
})

describe('the gift Woolly brings', () => {
  it('waits from the moment the server gave one until he brought it, and is this player’s', async () => {
    const { result } = await renderHook(() => useReadingGift())
    const tick = async (gave: number) => {
      read(Date.now(), 1)
      await act(async () => void (await sendMinutes(async () => gave)))
    }
    await tick(0)
    expect(result.current).toBe(false)
    await tick(1)
    await tick(0)
    expect(result.current).toBe(true)
    await act(async () => giftBrought())
    expect(result.current).toBe(false)
    await tick(1)
    await act(async () => bindMinutes('u2'))
    expect(result.current).toBe(false)
  })
})
