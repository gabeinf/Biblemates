// Tabitha's shop: trying on, the one on the house, buying, and what happens around it.
import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh, type Clothes, type PastureSave, type State } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { noteClothes } from '../../../lib/closet'
import { getMyLook, setMyLook } from '../../../lib/look-store'
import { DEFAULT_LOOK } from '../../../lib/sheepLook'
import { ClosetSheet } from '../sheets/ClosetSheet'
import { farm, openCloset, openFarm, setUi, tick, ui } from '../store'
import { advance, GUIDE } from '../story/steps'
import { open as tapPlace } from '../world/ground/taps'
import { ShopSheet } from './ShopSheet'

jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../../../jest.reanimated',
  )
  return reanimatedStub()
})
jest.mock('react-native-worklets', () => ({ scheduleOnRN: () => undefined }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }),
}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: 1 }),
}))
jest.mock('expo-router', () => ({ useIsFocused: () => true }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('../parts/ArtView', () => ({ ArtView: () => null }))
jest.mock('../parts/OutlinedTitle', () => ({ OutlinedTitle: () => null }))
jest.mock('../../ui/LambView', () => ({
  LambView: ({ look, mood }: { look: object; mood: string }) =>
    jest.requireActual<typeof import('react')>('react').createElement('View', {
      testID: 'sheep',
      accessibilityValue: { text: JSON.stringify({ ...look, mood }) },
    }),
}))

const TEN = Date.UTC(2026, 11, 23, 11)
const saves: PastureSave[] = []
const NEW: Clothes = { have: ['wool:cream'], free: true }
const OLD: Clothes = { have: ['wool:cream', 'neck:bandana'], free: false }
function open(clothes: Clothes, st: Partial<State> = {}, now = TEN) {
  openFarm({
    state: { ...fresh(20810), intro: 1, barn: 1, g: 99, place: 'town', coins: 1000, ch: 2, ...st },
    clock: { now, offset: 0, goals: 0, at: Date.now(), clothes },
    save: (s) => void saves.push(s),
  })
  setUi({ sheet: { k: 'shop', shop: 'tailor' } })
  return render(<ShopSheet open shop="tailor" />)
}
const button = (name: string | RegExp) => screen.queryByRole('button', { name })
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms))
const mirror = () =>
  JSON.parse(
    screen.getByTestId('sheep', { includeHiddenElements: true }).props.accessibilityValue
      .text as string,
  ) as Record<string, string>
const events = () => saves.flatMap((s) => s.ev)

beforeAll(loadSkia)
beforeEach(() => {
  jest.useFakeTimers({ now: TEN })
  saves.length = 0
  setMyLook({ ...DEFAULT_LOOK, name: 'Pip' })
})
afterEach(() => {
  jest.useRealTimers()
})

describe('trying on', () => {
  it('dresses the sheep in the shop and nowhere else, and costs nothing', async () => {
    const shop = await open(OLD)
    expect(mirror()).toMatchObject({ name: 'Pip', hat: 'none', mood: 'idle' })
    await press('Try on: Straw hat')
    expect(mirror().hat).toBe('straw')
    expect(screen.getByLabelText('Pip, wearing: Straw hat')).toBeTruthy()
    expect(screen.getByText('Only trying it on.')).toBeTruthy()
    expect(button('Wear it now')).toBeNull()
    await press('Glasses')
    await press('Try on: Shades')
    expect(mirror()).toMatchObject({ hat: 'none', glasses: 'sun' })
    expect(getMyLook()).toMatchObject({ hat: 'none', glasses: 'none' })
    expect(farm().st.coins).toBe(1000)
    // left in the middle of it: the next visit starts with the sheep as it is
    await shop.rerender(<ShopSheet open={false} shop="tailor" />)
    await shop.rerender(<ShopSheet open shop="tailor" />)
    expect(mirror()).toMatchObject({ hat: 'none', glasses: 'none' })
    expect(events()).toEqual([])
  })

  it('shows later things only as a shape with their chapter, and never the halo', async () => {
    await open(OLD)
    expect(screen.getAllByText('Opens in chapter 3')).toHaveLength(2)
    expect(screen.getByText('Opens in chapter 4')).toBeTruthy()
    expect(screen.queryByText(/crown|halo/i)).toBeNull()
    await press('A hat. Opens in chapter 4')
    expect(mirror().hat).toBe('none')
    expect(
      screen.getByText('Oh, that one is still on my table. It opens in chapter 4.'),
    ).toBeTruthy()
    await press('A hat, 10,000 coins, opens in chapter 4')
    expect(farm().clothes).toEqual(OLD)
    expect(events()).toEqual([])
  })
})

describe('the one on the house', () => {
  it('is any one thing of chapter 1, once', async () => {
    await open(NEW)
    await wait(400)
    expect(screen.getByText('Pick one, it’s on the house.')).toBeTruthy()
    expect(button('Buy Straw hat, 600 coins')).toBeTruthy()
    await press('Take Beanie, on the house')
    await press('Beanie, yours') // the second tap of a double tap
    expect(events()).toEqual([{ t: 'wear', k: 'hat:beanie', c: 0, d: 1 }])
    expect(farm()).toMatchObject({
      st: { coins: 1000 },
      clothes: { have: ['wool:cream', 'hat:beanie'], free: false },
    })
    await press('Neck')
    expect(button('Buy Bandana, 120 coins')).toBeTruthy()
    expect(button(/on the house/)).toBeNull()
    await press('Wool')
    expect(button('Cream wool, yours')).toBeTruthy()
  })

  it('does not count for dye', async () => {
    await open(NEW)
    await press('Wool')
    expect(button(/on the house/)).toBeNull()
    expect(button('Buy Charcoal wool, 2,500 coins')).toBeTruthy()
  })

  it('can be taken on the first trip to town, and the guide goes on as if nothing was', async () => {
    const step = GUIDE.findIndex((g) => g.k === 'buy')
    openFarm({
      state: { ...fresh(20810), intro: 1, barn: 1, g: step, place: 'town', ch: 1 },
      clock: { now: TEN, offset: 0, goals: 0, at: Date.now(), clothes: NEW },
      save: (s) => void saves.push(s),
    })
    tapPlace('tailor')
    expect(ui().sheet).toEqual({ k: 'shop', shop: 'tailor' })
    await render(<ShopSheet open shop="tailor" />)
    await press('Take Beanie, on the house')
    expect(farm().clothes?.have).toContain('hat:beanie')
    expect(farm().st.g).toBe(step)
    expect(advance(farm())).toBeNull() // seeds are still to be bought
    farm().buySeed('wheat')
    expect(advance(farm())).not.toBeNull()
    expect(farm().st.g).toBe(99)
  })
})

describe('buying', () => {
  it('pays, then asks where it goes: on the sheep', async () => {
    await open(OLD)
    await press('Buy Straw hat, 600 coins')
    expect(farm().st.coins).toBe(400)
    expect(events()).toEqual([{ t: 'wear', k: 'hat:straw', c: 600, d: 1 }])
    expect(mirror()).toMatchObject({ hat: 'straw', mood: 'happy' })
    expect(getMyLook().hat).toBe('none')
    await press('Wear it now')
    expect(getMyLook()).toMatchObject({ name: 'Pip', hat: 'straw' })
    expect(screen.getByText('You are wearing it.')).toBeTruthy()
    expect(button('Wear it now')).toBeNull()
    await wait(1600)
    expect(mirror().mood).toBe('idle')
  })

  it('or into the closet', async () => {
    await open(OLD)
    await press('Buy Straw hat, 600 coins')
    await press('Keep it in the closet')
    expect(mirror().hat).toBe('none')
    expect(getMyLook().hat).toBe('none')
    expect(farm().clothes?.have).toContain('hat:straw')
    await press('Try on: Straw hat') // it can still be put on here later
    expect(button('Wear it now')).toBeTruthy()
  })

  it('is refused with too few coins, and never happens twice', async () => {
    await open(OLD, { coins: 700 })
    await press('Buy Party hat, 750 coins')
    expect(farm().st.coins).toBe(700)
    expect(screen.getByText('Not quite enough coins. I will keep it on the hook.')).toBeTruthy()
    await press('Buy Straw hat, 600 coins')
    await press('Straw hat, yours')
    expect(screen.getByText('It is yours.')).toBeTruthy()
    expect(screen.queryByText('That one is yours already.')).toBeNull() // her thanks stand
    expect(farm().st.coins).toBe(100)
    expect(events()).toHaveLength(1)
  })

  it('dyes the wool, and the first color stays free', async () => {
    await open(OLD)
    await press('Wool')
    await press('Buy Butter wool, 400 coins')
    await press('Wear it now')
    expect(getMyLook().wool).toBe('butter')
    await press('Try on: Cream wool')
    await press('Wear it now')
    expect(getMyLook().wool).toBe('cream')
    expect(farm().st.coins).toBe(600)
  })

  it('ends at closing time with whatever is paid kept', async () => {
    await open(OLD, {}, Date.UTC(2026, 11, 23, 21, 59))
    await press('Buy Straw hat, 600 coins')
    jest.setSystemTime(TEN + 2 * 60_000)
    await act(async () => tick())
    expect(ui().sheet).toBeNull()
    expect(ui().line?.text).toBe('Closing time. Tabitha opens again at 6 AM.')
    expect(farm().clothes?.have).toContain('hat:straw')
    expect(getMyLook().hat).toBe('none')
  })
})

describe('from the closet at home', () => {
  afterEach(() => noteClothes(null))
  const home = async (h: number) => {
    noteClothes(OLD)
    openFarm({
      state: { ...fresh(20810), intro: 1, barn: 1, g: 99 },
      clock: { now: TEN + h * 3600e3, offset: 0, goals: 0, at: Date.now(), clothes: OLD },
    })
    openCloset()
    await render(<ClosetSheet open />)
  }
  it('goes to town on the cart, out of the house, once', async () => {
    await home(0)
    await fireEvent.press(screen.getByRole('tab', { name: 'Hats' }))
    await press('Crown, locked, 10,000 coins')
    const go = screen.getByRole('button', { name: 'Ride to town' })
    await fireEvent.press(go)
    await fireEvent.press(go)
    expect(ui()).toMatchObject({ sheet: null, room: null, ride: { to: 'town' } })
  })
  it('offers no ride to a shut shop', async () => {
    await home(12)
    await fireEvent.press(screen.getByRole('tab', { name: 'Hats' }))
    await press('Crown, locked, 10,000 coins')
    expect(button('Ride to town')).toBeNull()
    expect(screen.getByText(/It opens at 6 AM/)).toBeTruthy()
  })
})
