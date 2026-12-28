import { afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh, type State } from '@biblemates/pasture'
import { loadSkia } from '../../../jest.skia'
import { Hud } from './Hud'
import { intoView, railKeys, toolAt } from './hud/rail'
import { openScene } from '../../../test/pasture-scenes'
import { stageOf } from './stage'
import { farm, openFarm, run, say, setUi, ui } from './store'

jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../../jest.reanimated',
  )
  const enter = { duration: () => undefined }
  return { ...reanimatedStub(), FadeIn: enter, FadeOut: enter }
})
const mockSetOptions = jest.fn()
let mockQuests = 0
jest.mock('../../hooks/use-quest-state', () => ({ useQuestBadge: () => mockQuests }))
jest.mock('expo-router', () => {
  const screen = { setOptions: (o: object) => mockSetOptions(o) }
  const navigation = { getParent: () => screen }
  return { useNavigation: () => navigation }
})
jest.mock('expo-status-bar', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
  return { StatusBar: ({ style }: { style: string }) => <Text testID="status">{style}</Text> }
})
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 393, height: 852, scale: 3, fontScale: 1 }),
}))

const stage = stageOf({ width: 393, height: 852 }, { top: 59, bottom: 34 })
const open = async (scene: string) => {
  openScene(scene)
  await render(<Hud />)
}
beforeAll(loadSkia)
afterEach(() => {
  jest.useRealTimers()
})

/** A touch on the tool button: down, then up at a point of the screen given in design px. */
async function press(to: [number, number] | null, ms: number) {
  const button = screen.getByTestId('tool-button')
  const event = (x: number, y: number, timestamp: number) => ({
    nativeEvent: { pageX: x * stage.u, pageY: y * stage.u, timestamp },
  })
  const from: [number, number] = [260, stage.height / 2]
  await fireEvent(button, 'responderGrant', event(...from, 1000))
  const [x, y] = to ?? from
  await fireEvent(button, 'responderMove', event(x, y, 1000 + ms))
  await fireEvent(button, 'responderRelease', event(x, y, 1000 + ms))
}
/** The middle of the nth tool on the rail, in design px: 50 high, 6 apart, 8 more under the bag. */
const middle = (n: number): [number, number] => [
  256,
  stage.height / 2 - 410 / 2 + 8 + 25 + n * 56 + 8,
]

describe('the tool button', () => {
  it('picks the tool under the finger when pressed, slid and let go', async () => {
    await open('farm-day')
    await press(middle(2), 500) // bag, hoe, axe
    expect(farm().st.tool).toBe('axe')
    expect(ui().rail).toBe(false)
    expect(screen.getByRole('button', { name: 'Axe in hand. Open tools' })).toBeTruthy()
  })

  it('only opens on a tap, a press that never slides, or a slide that ends off the rail', async () => {
    for (const [to, ms] of [
      [null, 100],
      [null, 900],
      [[60, 300], 900],
    ] as const) {
      await open('farm-day')
      await press(to as [number, number] | null, ms)
      expect(farm().st.tool).toBe('hand')
      expect(ui().rail).toBe(true)
      await screen.unmount()
    }
  })

  it('turns into the rail and back: one of the two can be touched, the other is on its way', async () => {
    await open('farm-day')
    const button = () => screen.queryByRole('button', { name: /Open tools/ })
    expect(screen.queryByTestId('rail', { includeHiddenElements: true })).toBeNull()
    await fireEvent(screen.getByTestId('tool-button'), 'accessibilityTap')
    expect(screen.getByTestId('rail').props.pointerEvents).toBe('auto')
    expect(button()).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Close tools' }))
    // still drawn while it slides away
    const rail = screen.getByTestId('rail', { includeHiddenElements: true })
    expect(rail.props.pointerEvents).toBe('none')
    expect(screen.queryByRole('button', { name: 'Hoe' })).toBeNull()
    expect(button()).toBeTruthy()
    // turned round halfway
    await fireEvent(screen.getByTestId('tool-button'), 'accessibilityTap')
    expect(screen.getByTestId('rail').props.pointerEvents).toBe('auto')
  })

  it('offers only what the player owns', async () => {
    await open('farm-day')
    await act(() => run((f) => void (f.st.own = { axe: 1, pick: 1 })))
    expect(railKeys(farm())).toEqual(['bag', 'axe', 'pick'])
    expect(toolAt(railKeys(farm()), stage, 100, stage.height / 2)).toBeNull()
    await fireEvent(screen.getByTestId('tool-button'), 'accessibilityTap')
    expect(screen.queryByRole('button', { name: 'Hoe' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Axe' }))
    expect(farm().st.tool).toBe('axe')
    await fireEvent.press(screen.getByRole('button', { name: 'Put it away' }))
    expect(farm().st.tool).toBe('hand')
  })
})

describe('what floats over the world', () => {
  it('names everything that can be tapped', async () => {
    await open('tools-menu')
    for (const name of [
      'Chapter 2, Water in the well, 300 of 900 coins. Our story',
      'Go to town',
      'Bag',
      'Hoe',
      'Axe',
      'Pickaxe',
      'Seeds',
      'Water',
      'Build',
      'Close tools',
      'Hide tabs',
    ])
      expect(screen.getByRole('button', { name })).toBeTruthy()
    expect(screen.getByLabelText('640 coins')).toBeTruthy()
    expect(screen.getByLabelText('Spring 3, 11:00 AM')).toBeTruthy()
  })

  it('closes the menu when a sheet opens over it', async () => {
    await open('tools-menu')
    await fireEvent.press(screen.getByRole('button', { name: /Our story$/ }))
    expect(ui().rail).toBe(false)
  })

  it('lists mixed seeds first and says which are held', async () => {
    await open('tool-seeds')
    const seeds = screen.getAllByRole('button', { name: /^Hold / })
    expect(seeds[0]!.props.accessibilityLabel).toBe('Hold Mixed seeds, 4 left')
    expect(seeds[0]!.props.accessibilityState).toMatchObject({ selected: true })
    await fireEvent.press(seeds[1]!)
    expect(farm().st.sel).not.toBe('mixed')
  })

  it('drops a text hint after four seconds, and shows energy with a held tool', async () => {
    jest.useFakeTimers()
    await open('tool-water')
    const hint = 'Drag over crops or turned soil. Tap Water again to put it away.'
    expect(screen.getByLabelText(hint)).toBeTruthy()
    await act(() => jest.advanceTimersByTime(4100))
    expect(screen.queryByLabelText(hint)).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: /^Energy 100 of 110/ }))
    expect(ui().sheet).toEqual({ k: 'eat' })
  })

  it('hides and shows the tabs, and puts a held tool away with the same arrow', async () => {
    await open('farm-day')
    await fireEvent.press(screen.getByRole('button', { name: 'Hide tabs' }))
    expect(ui().bar).toBe(false)
    expect(screen.queryByTestId('tab-dot')).toBeNull() // no tab behind it has a badge
    await fireEvent.press(screen.getByRole('button', { name: 'Show tabs' }))
    expect(ui().bar).toBe(true)
  })

  it('has a dot on the arrow only while a hidden tab shows a badge', async () => {
    mockQuests = 2
    await open('farm-day')
    expect(screen.queryByTestId('tab-dot')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Hide tabs' }))
    expect(screen.getByTestId('tab-dot')).toBeTruthy()
    mockQuests = 0
  })

  it('counts on the bag what has come in since it was last opened', async () => {
    await open('tools-menu')
    await act(() => run((f) => f.buySeed('wheat', 2)))
    expect(screen.getByRole('button', { name: 'Bag, 2 new' })).toBeTruthy()
    await act(() => run((f) => void (f.st.seeds.wheat = 0)))
    expect(screen.getByRole('button', { name: 'Bag' })).toBeTruthy()
  })

  it('has a bubble over the market box and the well', async () => {
    await open('farm-day')
    await act(() =>
      run((f) => {
        f.st.box = { radish: 2 }
        f.st.water = 0
      }),
    )
    await fireEvent.press(screen.getByRole('button', { name: /can is empty. Refill/ }))
    await fireEvent.press(screen.getByRole('button', { name: /^Market box, sells in/ }))
    expect(ui().sheet).toEqual({ k: 'box' })
  })

  it('gives way to a talk, and shows the message', async () => {
    await open('talk-sheep')
    expect(screen.queryByTestId('hud')).toBeNull()
    await act(() => say('Hello'))
    expect(screen.getByText('Hello')).toBeTruthy()
  })
})

describe('the seed strip', () => {
  it('shows the chosen packet whole, clear of the fade, and moves no further than that', () => {
    const at = (x: number) => ({ x, w: 60 })
    expect(intoView(at(100), 0, 300, 16)).toBe(0)
    expect(intoView(at(280), 0, 300, 16)).toBe(56)
    expect(intoView(at(100), 200, 300, 16)).toBe(84)
    expect(intoView(at(8), 200, 300, 16)).toBe(0)
  })
})

describe('the phone’s clock and battery', () => {
  const at = async (hour: number) => {
    const now = Date.UTC(2026, 11, 23) + hour * 3600e3
    const state: Partial<State> = {
      ...fresh(Math.floor((now / 1000 - 6 * 3600) / 86400)),
      intro: 1,
      g: 99,
    }
    openFarm({ state, clock: { now, offset: 0, goals: 0, at: Date.now() } })
    await render(<Hud />)
    return screen.getByTestId('status').props.children
  }
  it('are light on an evening or late sky and dark by day', async () => {
    const native = () => mockSetOptions.mock.lastCall?.[0]
    expect(await at(11)).toBe('dark')
    expect(native()).toEqual({ statusBarStyle: 'dark' })
    await screen.unmount()
    expect(await at(20.8)).toBe('light')
    await screen.unmount()
    expect(await at(23.5)).toBe('light')
    expect(native()).toEqual({ statusBarStyle: 'light' })
    await screen.unmount()
    expect(native()).toEqual({ statusBarStyle: 'dark' })
  })
  it.each([
    ['guide-01-story', 'light'],
    ['chapter-complete', 'light'],
    ['season-card', 'light'],
    ['good-morning', 'dark'],
    ['talk-barnaby', 'dark'],
    ['shop-seeds', 'dark'],
  ])('over %s they are %s', async (scene, style) => {
    await open(scene)
    expect(screen.getByTestId('status')).toHaveTextContent(style)
  })
  it('stay light in a shop in the evening', async () => {
    await at(20.8)
    await act(() => setUi({ sheet: { k: 'shop', shop: 'barn' } }))
    expect(screen.getByTestId('status')).toHaveTextContent('light')
    // the sale collected late: its sunrise is pale at any hour
    await act(() => setUi({ sheet: null, scene: { k: 'morning' } }))
    expect(screen.getByTestId('status')).toHaveTextContent('dark')
    // paid: the coins fly over the farm and its evening sky
    await act(() => setUi({ scene: { k: 'morning', paid: true } }))
    expect(screen.getByTestId('status')).toHaveTextContent('light')
  })
})
