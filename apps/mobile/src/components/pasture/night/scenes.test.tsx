import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh, type State } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { CartRide, RIDE_MS, SKIP_AFTER, stripAt, tipFor } from '../ride/CartRide'
import { openScene } from '../../../../test/pasture-scenes'
import { BoxSheet } from '../sheets/BoxSheet'
import { farm, hour, light, openFarm, setUi, ui, useUi } from '../store'
import { GoodMorning, goodDay, saleLines } from './GoodMorning'
import { FADE_MS, Night, NIGHT_MS } from './Night'

type Frame = (f: { timestamp: number }) => void
let mockFrame: Frame = () => undefined
let mockStill = false

jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../../../jest.reanimated',
  )
  const { useState } = jest.requireActual<typeof import('react')>('react')
  const fade = { delay: () => ({ duration: () => undefined }) }
  return {
    ...reanimatedStub(),
    FadeInDown: fade,
    useFrameCallback: (f: Frame) => void (mockFrame = f),
    useReducedMotion: () => mockStill,
    // keeps its value from one drawing to the next
    useSharedValue: (value: unknown) =>
      useState(() => ({ value, get: () => value, set: () => undefined }))[0],
  }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('../../ui/OutlinedTitle', () => ({ OutlinedTitle: () => null }))
jest.mock('../../ui/LambView', () => ({ LambView: () => null }))

const DAY = Math.floor((Date.UTC(2026, 11, 23, 7) / 1000 - 6 * 3600) / 86400)
const open = (more: Partial<State>) =>
  openFarm({
    state: { ...fresh(DAY), intro: 1, barn: 1, wellok: 1, g: 99, ...more },
    clock: { now: Date.UTC(2026, 11, 23, 7), offset: 0, goals: 0, at: Date.now() },
  })
const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms))

beforeAll(loadSkia)
beforeEach(() => void jest.useFakeTimers())
afterEach(() => void jest.useRealTimers())

describe('the night', () => {
  afterEach(() => void (mockStill = false))
  /** Every hour the sky shows, frame by frame, without the turn of midnight. */
  const play = () => {
    const seen: number[] = []
    for (let t = 0; t <= NIGHT_MS; t += 50) {
      mockFrame({ timestamp: 9000 + t })
      const last = seen.at(-1) ?? light.value
      seen.push(last + ((((light.value - last) % 24) + 36) % 24) - 12)
    }
    return seen
  }
  const saw = (h: number, ago = 1) => ({ fd: DAY - ago, saw: (DAY - ago) * 24 + h })

  it('plays once for three missed dawns and settles all three', async () => {
    open({ fd: DAY - 3, day: 4, box: { wheat: 3 } })
    expect(ui().scene?.k).toBe('night')
    // two settled at once, the third waits for the night
    expect(farm().st.fd).toBe(DAY - 1)
    await render(<Night />)
    await wait(NIGHT_MS + 100)
    expect(farm().st).toMatchObject({ fd: DAY, day: 7 })
    expect(ui().scene?.k).toBe('morning')
    expect(farm().st.report?.box).toEqual({ wheat: 3 })
  })

  it.each([
    ['one night, into the morning', 21, 1, 7, 10],
    ['one day, into the evening', 21, 1, 21, 24],
    ['three days', 12, 3, 21, 81],
  ])('sweeps from the last look to now in one move: %s', async (_, from, ago, to, hours) => {
    openFarm({
      state: { ...fresh(DAY), intro: 1, barn: 1, wellok: 1, g: 99, ...saw(from, ago) },
      clock: { now: Date.UTC(2026, 11, 23, to), offset: 0, goals: 0, at: Date.now() },
    })
    await render(<Night />)
    const seen = play()
    expect(seen[0]).toBeCloseTo(from, 2)
    expect(seen.at(-1)! - from).toBeCloseTo(hours, 1)
    expect(light.value).toBeCloseTo(hour(), 1) // nothing left to jump
    const steps = seen.slice(1).map((v, i) => v - seen[i]!)
    // always on, never a stop on the way: faster up to the middle, slower after it
    const mid = steps.length / 2
    steps.forEach((v, i) => {
      expect(v).toBeGreaterThan(0)
      if (i) expect((v - steps[i - 1]!) * (i <= mid ? 1 : -1)).toBeGreaterThan(-0.02)
    })
  })

  it('turns the farm at the dawn it passes, once', async () => {
    open({ ...saw(21), box: { wheat: 1 } }) // 9 PM to 7 AM: dawn is nine tenths of the way
    await render(<Night />)
    const dawnAt = (Math.acos(1 - 2 * 0.9) / Math.PI) * NIGHT_MS
    await wait(dawnAt - 50)
    expect(farm().st.fd).toBe(DAY - 1)
    await wait(100)
    expect(farm().st).toMatchObject({ fd: DAY, day: 2 })
    await wait(NIGHT_MS)
    expect(farm().st.day).toBe(2)
  })

  it('goes on where it was when it is drawn again', async () => {
    open({ ...saw(21), box: { wheat: 1 } })
    const { rerender } = await render(<Night />)
    mockFrame({ timestamp: 1000 })
    mockFrame({ timestamp: 1000 + NIGHT_MS / 2 })
    const before = light.value
    await rerender(<Night />)
    mockFrame({ timestamp: 1000 + NIGHT_MS / 2 })
    expect(before).toBeCloseTo(2, 1)
    expect(light.value).toBeCloseTo(before, 5)
  })

  it('is a fade with reduced motion', async () => {
    mockStill = true
    open(saw(21))
    await render(<Night />)
    mockFrame({ timestamp: 5 })
    expect(light.value).toBeCloseTo(21, 2)
    await wait(FADE_MS)
    expect(light.value).toBeCloseTo(7, 2)
    expect(farm().st.fd).toBe(DAY)
    expect(ui().scene?.k).toBe('night')
    await wait(FADE_MS)
    expect(ui().scene).toBeNull()
  })
})

describe('good morning', () => {
  it('greets by the hour', () => {
    expect([2, 6, 11.9, 12, 16.9, 17, 21].map(goodDay)).toEqual([
      'Good evening',
      'Good morning',
      'Good morning',
      'Good afternoon',
      'Good afternoon',
      'Good evening',
      'Good evening',
    ])
  })
  it('lists the sale cheapest first and pays it once', async () => {
    openScene('good-morning')
    const sum = farm().st.report!.sum,
      coins = farm().st.coins
    expect(saleLines(farm()).map((l) => l.k)).toEqual(['wheat', 'radish', 'carrot'])
    const Shown = () => (useUi((s) => s.scene?.k) === 'morning' ? <GoodMorning /> : null)
    await render(<Shown />)
    expect(screen.getByLabelText(`Total ${sum} coins`)).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Collect coins' }))
    await wait(2000)
    expect(farm().st.coins).toBe(coins + sum)
    expect(farm().st.report).toBeNull()
    expect(ui().scene?.k).not.toBe('morning')
  })
})

describe('the cart ride', () => {
  it('cannot be skipped before 1.4 s, then a tap arrives', async () => {
    openScene('ride-to-town')
    await render(<CartRide to="town" />)
    const skip = () => fireEvent.press(screen.getByRole('button', { name: /Going to town.*Skip/ }))
    await wait(SKIP_AFTER - 100)
    await skip()
    expect(ui().place).toBe('farm')
    await wait(100)
    await skip()
    expect(ui().place).toBe('town')
  })
  it('arrives by itself', async () => {
    openScene('ride-to-town')
    await render(<CartRide to="town" />)
    await wait(RIDE_MS)
    expect(ui()).toMatchObject({ place: 'town', ride: null })
  })
  it('passes the scenery backwards: left to town, right going home', () => {
    const step = (town: boolean) => stripAt(1100, 4000, town) - stripAt(1000, 4000, town)
    expect(step(true)).toBeGreaterThan(0)
    expect(step(false)).toBeLessThan(0)
    // two lengths are drawn: the screen is always covered
    for (const town of [true, false])
      for (let t = 0; t < 4000; t += 100) {
        expect(stripAt(t, 4000, town)).toBeLessThanOrEqual(0)
        expect(stripAt(t, 4000, town)).toBeGreaterThanOrEqual(-598)
      }
  })
  it('does not drive on when another farm was opened under it', async () => {
    openScene('ride-to-town')
    const { rerender } = await render(<CartRide to="town" />)
    openScene('farm-day')
    await rerender(<CartRide to="town" there />)
    await wait(RIDE_MS)
    expect(ui().place).toBe('farm')
  })
  it('says one useful thing', () => {
    openScene('ride-to-town')
    expect(tipFor(farm(), 'town', 11)).toMatch(/bakery/)
    expect(tipFor(farm(), 'town', 23)).toBe('The shops are closed until 6 AM.')
    expect(tipFor(farm(), 'farm')).toBe('24 crops are ready to pick.')
  })
})

describe('the market box', () => {
  it('sends crops flying in, hidden from a screen reader', async () => {
    open({ fd: DAY, bag: { wheat: 6 } })
    setUi({ sheet: { k: 'box' } })
    await render(<BoxSheet open />)
    const flying = () => screen.queryAllByTestId('flight', { includeHiddenElements: true })
    await fireEvent.press(screen.getByRole('button', { name: 'Put in Wheat' }))
    expect(flying()).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Put everything in' }))
    expect(flying()).toHaveLength(5) // at most four of a kind
  })
})
