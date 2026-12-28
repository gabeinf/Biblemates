import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh, type PastureSave } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { farm, farmDay, hour, openFarm, sweep, ui } from '../store'
import { DevPanel } from './Panel'

let mockMoved: number | null = null
const mockReload = jest.fn()
jest.mock('expo', () => ({
  ...(jest.requireActual('expo') as object),
  reloadAppAsync: async () => mockReload(),
}))
jest.mock('../../../lib/clock', () => ({
  now: () => new Date(Date.now() + (mockMoved ?? 0)),
  isPreview: () => mockMoved !== null,
  preview: (ms: number) => void (mockMoved = ms),
}))

const NOW = Date.UTC(2026, 11, 23, 11)
const DAY = Math.floor((NOW / 1000 - 6 * 3600) / 86400)
const DAY_MS = 86_400_000
const saves: PastureSave[] = []
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
/** Slides to `h`. */
const slide = async (h: number) => {
  const track = screen.getByTestId('hour-slider')
  const wide = (track.props.style as { width: number }).width
  await fireEvent(track, 'responderMove', { nativeEvent: { locationX: (h / 24) * wide } })
}

beforeAll(loadSkia)
beforeEach(() => {
  jest.useFakeTimers({
    now: NOW,
    doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'queueMicrotask', 'nextTick'],
  })
  mockMoved = null
  mockReload.mockClear()
  saves.length = 0
  openFarm({
    state: { ...fresh(DAY), intro: 1, barn: 1, wellok: 1, g: 99, coins: 55 },
    clock: { now: NOW, offset: 0, goals: 0, at: Date.now() },
    save: (s) => void saves.push(s),
  })
})

describe('the test panel', () => {
  it('turns through Pro real, on and off', async () => {
    await render(<DevPanel focused />)
    await press('Test panel')
    for (const now of ['real', 'on', 'off']) await press(`Pro: ${now}`)
    expect(screen.getByText('Pro: real')).toBeTruthy()
  })

  it('changes nothing until a time is chosen', async () => {
    await render(<DevPanel focused />)
    await press('Test panel')
    expect(screen.getByText('DEV')).toBeTruthy()
    expect(ui().test).toBe(0)
  })

  it('sets the hour of the same farm day', async () => {
    await render(<DevPanel focused />)
    await press('Test panel')
    await slide(21)
    await press('Set 9:00 PM')
    expect(screen.getByText('TEST FARM')).toBeTruthy()
    expect([hour(), farmDay()]).toEqual([expect.closeTo(21, 1), DAY])
    await slide(2)
    await press('Set 2:00 AM')
    expect([hour(), farmDay()]).toEqual([expect.closeTo(2, 1), DAY])
    expect(ui().scene).toBeNull()
  })

  it('skips to 9 PM tomorrow through the whole night', async () => {
    await render(<DevPanel focused />)
    await press('Test panel')
    await slide(21)
    await press('Skip to 9:00 PM tomorrow')
    expect(ui().scene).toEqual({ k: 'night' })
    expect(sweep().to - sweep().from).toBeCloseTo(34, 1)
    expect(sweep().from % 24).toBeCloseTo(11, 1)
  })

  it('goes away for days, one after another, and back to real time with nothing saved', async () => {
    await render(<DevPanel focused />)
    await press('Test panel')
    await press('Next day')
    expect(farmDay()).toBe(DAY + 1)
    await act(() => void farm().turn())
    const first = ui().test
    await press('7 days away')
    expect(farmDay()).toBe(DAY + 8)
    expect(ui().test).toBeGreaterThan(first) // a night of its own
    await press('Back to real time')
    expect(screen.getByText('DEV')).toBeTruthy()
    expect([farmDay(), farm().st.fd, farm().st.coins]).toEqual([DAY, DAY, 55])
    expect(saves).toHaveLength(0)
  })

  it('leaves the number on the bag of the real farm alone', async () => {
    farm().buySeed('wheat', 2)
    await render(<DevPanel focused />)
    await press('Test panel')
    await slide(12)
    await press('Set 12:00 PM')
    expect(farm().newCount()).toBe(2)
    farm().st.news = {} // the bag, opened there
    await press('Back to real time')
    expect(farm().newCount()).toBe(2)
  })

  it('puts the real farm back when the tab is left', async () => {
    const { rerender } = await render(<DevPanel focused />)
    await press('Test panel')
    await press('Next day')
    await rerender(<DevPanel focused={false} />)
    expect([ui().test, farmDay()]).toEqual([0, DAY])
  })

  it('takes quests, Today and the season to another date, and only there', async () => {
    const { rerender } = await render(<DevPanel focused />)
    await press('Test panel')
    await slide(12)
    await press('Set 12:00 PM')
    await press('Back to real time')
    expect([mockMoved, mockReload.mock.calls.length]).toEqual([null, 0]) // the farm's hour alone

    await press('3 days away')
    const there = Math.round(mockMoved! / DAY_MS)
    expect(there).toBeGreaterThanOrEqual(3)
    expect(
      screen.getByText('Quests, Today and the season too. Nothing is saved or sent.'),
    ).toBeTruthy()
    // to the other tabs and back: the date stays, on a copy of the farm again
    await rerender(<DevPanel focused={false} />)
    expect(ui().test).toBe(0)
    expect(mockMoved).not.toBeNull()
    await rerender(<DevPanel focused />)
    expect(ui().test).toBeGreaterThan(0)
    expect(farmDay()).toBeGreaterThan(DAY)
    await press('Back to real time')
    expect(mockReload).toHaveBeenCalledTimes(1)
    expect(saves).toHaveLength(0)
  })
})
