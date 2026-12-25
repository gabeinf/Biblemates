import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { farm, openFarm, setUi, tick, ui, type ShopKey } from '../store'
import { openScene } from '../scenes'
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
  useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 393, height: 852, scale: 3, fontScale: 1 }),
}))
jest.mock('../parts/ArtView', () => ({ ArtView: () => null }))
jest.mock('../parts/OutlinedTitle', () => ({ OutlinedTitle: () => null }))

beforeAll(loadSkia)
beforeEach(() => {
  jest.useFakeTimers({ now: Date.UTC(2026, 11, 23, 11) })
})
afterEach(() => {
  jest.useRealTimers()
})

async function visit(scene: string, shop: ShopKey) {
  openScene(scene)
  return render(<ShopSheet open shop={shop} />)
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms))

describe('buying', () => {
  it('takes the coins and adds the seed, and Barnaby says so', async () => {
    await visit('shop-seeds', 'barn')
    await press('Buy Wheat, 10 coins')
    expect(farm().st.coins).toBe(630)
    expect(farm().st.seeds.wheat).toBe(13)
    expect(screen.getByLabelText('630 coins')).toBeTruthy()
  })

  it('buys the chosen quantity from the detail', async () => {
    await visit('shop-seeds', 'barn')
    await press('Wheat, 1 night, 12 held')
    await press('More')
    await press('More')
    await press('Buy 3 Wheat, 30 coins')
    expect(farm().st.coins).toBe(610)
    expect(farm().st.seeds.wheat).toBe(15)
  })

  it('refuses when the coins are short', async () => {
    await visit('shop-tools', 'smith')
    await press('Buy Wide hoe, 900 coins')
    expect(farm().st.coins).toBe(640)
    expect(farm().st.wide).toBeFalsy()
    expect(screen.getByText('Not enough coins yet. It will keep.')).toBeTruthy()
  })

  it('sells two streak freezes at most, and none before the server does', async () => {
    const shop = await visit('shop-market', 'market')
    await press('Buy a streak freeze, 150 coins')
    expect(farm()).toMatchObject({ freezes: 2, st: { coins: 490 } })
    await press('Streak freeze, you hold the most')
    expect(farm().st.coins).toBe(490)
    expect(screen.getByText('Two is all I let anyone carry, love.')).toBeTruthy()
    await shop.unmount()
    openScene('shop-market')
    farm().freezes = null
    await render(<ShopSheet open shop="market" />)
    expect(screen.queryByText('Streak freeze')).toBeNull()
  })

  it('sells bread, lumber and pieces', async () => {
    await visit('shop-bakery', 'bakery')
    await press('Buy a loaf, 40 coins')
    expect(farm().st.bread).toBe(1)
    await screen.unmount()
    await visit('shop-market', 'market')
    await press('Buy Stone path × 10, 60 coins')
    expect(farm().st.decor.path).toBe(10)
    await screen.unmount()
    await visit('shop-noa-coop', 'carp')
    await press('Buy 10 wood, 60 coins')
    expect(farm().st.mat.wood).toBe(95)
  })
})

describe('closed hours', () => {
  it('will not open after 10 PM, except on the first trip of the guide', () => {
    openScene('town-closed')
    tapPlace('barn')
    expect(ui().sheet).toBeNull()
    expect(ui().line?.text).toBe('Closed for the night. Barnaby opens at 6 AM.')
    farm().st.g = 12
    tapPlace('barn')
    expect(ui().sheet).toEqual({ k: 'shop', shop: 'barn' })
  })

  it('shuts an open shop when 10 PM comes', async () => {
    const at = Date.now()
    openFarm({
      state: { ...fresh(20810), intro: 1, g: 99, place: 'town' },
      clock: { now: Date.UTC(2026, 11, 23, 21, 59), offset: 0, goals: 0, at },
    })
    await act(async () => setUi({ sheet: { k: 'shop', shop: 'smith' } }))
    await render(<ShopSheet open shop="smith" />)
    jest.setSystemTime(at + 2 * 60_000)
    await act(async () => tick())
    expect(ui().sheet).toBeNull()
    expect(ui().line?.text).toBe('Closing time. Tubal opens again at 6 AM.')
  })
})

describe('naming a hen', () => {
  it('takes the coins only once she has a name of at most 12 characters', async () => {
    await visit('shop-noa-coop', 'carp')
    await screen.unmount()
    await visit('shop-noa-hens', 'carp')
    await press('Buy White hen, 250 coins')
    expect(farm().st.coins).toBe(640)
    const save = screen.getByRole('button', { name: 'Name her for 250 coins' })
    expect(save.props.accessibilityState.disabled).toBe(true)
    const field = screen.getByLabelText('Her name')
    expect(field.props.maxLength).toBe(12)
    await fireEvent.changeText(field, '  Honey   Comb the Great ')
    await press('Name her for 250 coins')
    expect(farm().st.coins).toBe(390)
    expect(farm().st.hens.at(-1)).toMatchObject({ n: 'Honey Comb t', c: 'white' })
  })

  it('renames without a charge', async () => {
    await visit('shop-noa-hens', 'carp')
    await press('Rename Dot')
    await fireEvent.changeText(screen.getByLabelText('Her name'), 'Pearl')
    await press('Save')
    expect(farm().st.hens[0].n).toBe('Pearl')
    expect(farm().st.coins).toBe(640)
  })
})

it('closes only the seed detail on a tap outside it', async () => {
  openScene('seed-detail')
  await render(<ShopSheet open shop="barn" seed="carrot" />)
  const [, outside] = screen.getAllByTestId('sheet-dim', { includeHiddenElements: true })
  await fireEvent.press(outside)
  expect(screen.getByRole('button', { name: 'Buy Carrot, 20 coins' })).toBeTruthy()
})

it('opens on the seed it is asked for and tells our story', async () => {
  openScene('seed-detail')
  const view = await render(<ShopSheet open shop="barn" seed="carrot" />)
  await wait(400)
  expect(screen.getByRole('button', { name: 'Buy 1 Carrot, 20 coins' })).toBeTruthy()
  await view.unmount()
  await visit('our-story', 'story')
  expect(screen.getByLabelText(/Chapter 2, now\. Water in the well/)).toBeTruthy()
})
