import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh, type State } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { CartRide, RIDE_MS, SKIP_AFTER, tipFor } from '../ride/CartRide'
import { openScene } from '../scenes'
import { BoxSheet } from '../sheets/BoxSheet'
import { farm, openFarm, setUi, ui, useUi } from '../store'
import { GoodMorning, saleLines } from './GoodMorning'
import { Night, NIGHT_MS } from './Night'

jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../../../jest.reanimated',
  )
  const fade = { delay: () => ({ duration: () => undefined }) }
  return { ...reanimatedStub(), FadeInDown: fade }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('../parts/OutlinedTitle', () => ({ OutlinedTitle: () => null }))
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
  it('plays once for three missed dawns and settles all three', async () => {
    open({ fd: DAY - 3, day: 4, box: { wheat: 3 } })
    expect(ui().scene?.k).toBe('night')
    // two settled at once, the third waits for the night
    expect(farm().st.fd).toBe(DAY - 1)
    await render(<Night />)
    await wait(NIGHT_MS * 0.6)
    expect(farm().st).toMatchObject({ fd: DAY, day: 7 })
    await wait(NIGHT_MS)
    expect(ui().scene?.k).toBe('morning')
    expect(farm().st.report?.box).toEqual({ wheat: 3 })
  })
})

describe('good morning', () => {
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
