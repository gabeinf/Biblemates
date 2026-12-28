// There is one Barnaby: in every scene, at every hour, he is drawn at most once.
import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, render, screen } from '@testing-library/react-native'
import { PA } from '@biblemates/pasture'
import { loadSkia } from '../../../jest.skia'
import { PastureGame } from './PastureGame'
import { openScene, SCENES } from '../../../test/pasture-scenes'
import { stageOf } from './stage'
import { NightLayer } from './night/Night'
import { arrive, endScene, farm, run, setUi, travel, ui } from './store'
import { Animals } from './world/Animals'
import { sync, useBarnabyOut, useHerd, walkers, whereIs } from './world/animals/herd'

jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../../jest.reanimated',
  )
  const enter: object = { duration: () => undefined, delay: () => enter }
  return { ...reanimatedStub(), FadeIn: enter, FadeOut: enter, FadeInDown: enter }
})
jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  useNavigation: () => ({ getParent: () => undefined }),
  useRouter: () => ({}),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('react-native-gesture-handler', () => ({
  usePanGesture: (c: object) => c,
  GestureDetector: ({ children }: { children: unknown }) => children,
}))
jest.mock('../../hooks/use-auth-context', () => ({ useUserId: () => 'u1' }))
jest.mock('../ui/LambView', () => ({ LambView: () => null }))
jest.mock('../ui/OutlinedTitle', () => ({ OutlinedTitle: () => null }))
// a drawing says what it draws
jest.mock('./parts/ArtImage', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return { ArtImage: ({ svg }: { svg: string }) => <View testID="art" accessibilityHint={svg} /> }
})
jest.mock('./parts/ArtView', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return { ArtView: ({ svg }: { svg: string }) => <View testID="art" accessibilityHint={svg} /> }
})
// the canvas: only whether his walker is out, and in the place that is shown
jest.mock('./world/animals/Walker', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return { Walker: ({ id }: { id: string }) => <View testID={`walks-${id}`} /> }
})
jest.mock('./world/World', () => ({ World: () => <MockWalker /> }))
function MockWalker() {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  const { herd } = useHerd()
  const out = useBarnabyOut()
  return out && herd.some((w) => w.name === 'Barnaby') ? <View testID="walker" /> : null
}

/** His scarf and the pink of his ears: together in every one of his drawings, and in nobody else's. */
const HIS = [PA.barnaby({ cls: 'talk' }), PA.portrait.dk({}), PA.mini(), PA.ride.back()]
const his = (svg: string) => svg.includes('#3F8F86') && svg.includes('#E9B7A8')
const stage = stageOf({ width: 393, height: 852 }, { top: 59, bottom: 34 })
const all = { includeHiddenElements: true }
/** On views, plus what is drawn straight on a canvas: the ride's cart, the sunrise of Good Morning, the night's cart. */
const count = () =>
  screen.queryAllByTestId('art', all).filter((a) => his(a.props.accessibilityHint as string))
    .length +
  screen.queryAllByTestId('walker', all).length +
  screen.queryAllByTestId('ride', all).length +
  (ui().scene?.k === 'morning' && !(ui().scene as { paid?: boolean }).paid ? 1 : 0)

beforeAll(loadSkia)
beforeEach(() => void jest.useFakeTimers())
afterEach(() => void jest.useRealTimers())

describe('one Barnaby', () => {
  it('is known by his drawings', () => {
    expect(HIS.every(his)).toBe(true)
    expect([PA.portrait.beav(), PA.keeper.tailor({}), PA.ride.front()].some(his)).toBe(false)
  })

  const HOURS = [5.7, 11, 18.3, 20.8, 23.5]
  it.each(Object.keys(SCENES))('%s, at every hour', async (name) => {
    for (const h of HOURS) {
      openScene(name, h)
      sync()
      await render(<PastureGame focused />)
      expect(count()).toBeLessThanOrEqual(1)
      await act(() => jest.advanceTimersByTime(1000))
      expect(count()).toBeLessThanOrEqual(1)
      await screen.unmount()
    }
  })

  it('is out walking on a plain farm, and again after a talk', async () => {
    openScene('farm-day')
    sync()
    await render(<PastureGame focused />)
    expect(screen.getByTestId('walker', all)).toBeTruthy()
    await act(() => setUi({ sheet: { k: 'shop', shop: 'barn' } }))
    expect(screen.queryByTestId('walker', all)).toBeNull()
    await act(() => setUi({ sheet: null }))
    expect(screen.queryByTestId('walker', all)).toBeNull() // his sheet is still sliding away
    await act(() => jest.advanceTimersByTime(500))
    expect(screen.getByTestId('walker', all)).toBeTruthy()
  })

  it('stays on the cart until its circle has closed', async () => {
    openScene('farm-day')
    sync()
    await render(<PastureGame focused />)
    await act(() => travel('town'))
    for (let t = 0; t < 4500; t += 100) {
      expect(count()).toBe(1)
      await act(() => jest.advanceTimersByTime(100))
      if (!screen.queryByTestId('ride', all)) break
    }
    expect(ui().place).toBe('town')
    await act(() => jest.advanceTimersByTime(600))
    expect(count()).toBe(1)
  })

  it('hauls the box overnight, then stands where the cart stopped until he drives to town', async () => {
    // the real animals and the real cart: only their drawings are left out
    const world = (
      <>
        <Animals stage={stage} />
        <NightLayer stage={stage} />
      </>
    )
    openScene('night')
    await render(world)
    const him = () => walkers().find((w) => w.name === 'Barnaby')!
    expect(ui().cart).toBe(true)
    expect(screen.queryByTestId('walks-barnaby')).toBeNull()
    expect(screen.getAllByTestId(/^walks-sheep/).length).toBeGreaterThan(0)
    expect(him().c).toBeLessThan(14)
    await act(() => jest.advanceTimersByTime(5000))
    expect(ui().cart).toBe(true) // still on his way back
    expect(screen.queryByTestId('walks-barnaby')).toBeNull()
    await act(() => jest.advanceTimersByTime(1000))
    expect(ui().cart).toBe(false)
    expect(him()).toMatchObject({ c: 74, r: 3 })
    await act(() => jest.advanceTimersByTime(500))
    expect(screen.getByTestId('walks-barnaby')).toBeTruthy()
    expect(whereIs(him(), him().walk.value.t0)).toEqual({ x: 2106 - 31, y: 226 + 37.2 - 32 })
    await act(() => {
      run((f) => f.turn())
      endScene()
      run((f) => f.collect())
      endScene()
    })
    expect(him()).toMatchObject({ c: 74, r: 3 })
    await act(() => {
      travel('town')
      arrive('town')
    })
    expect(him().c).toBeLessThan(14)
  })

  it('has no cart to pull with an empty box', async () => {
    openScene('night')
    farm().st.box = {}
    await render(<NightLayer stage={stage} />)
    expect(ui().cart).toBe(false)
  })
})
