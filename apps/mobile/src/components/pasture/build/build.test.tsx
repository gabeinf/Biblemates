import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { GY, key, TH, TW } from '@biblemates/pasture'
import { lift, press, slide } from '../input'
import { openScene } from '../../../../test/pasture-scenes'
import { farm, flush, openFarm, run, setUi, tapAt, ui, useUi } from '../store'
import { planOf } from '../world/field/plan'
import { tapGround } from '../world/ground/taps'
import { spots, townOf } from '../world/ground/town'
import { BuildMode } from './BuildMode'

jest.mock('react-native-gesture-handler', () => ({ usePanGesture: (c: unknown) => c }))
jest.mock('@shopify/react-native-skia', () => ({}))
jest.mock('../parts/ArtImage', () => ({ ArtImage: () => null }))

function Screen() {
  const build = useUi((s) => s.build)
  return build ? <BuildMode build={build} /> : null
}
/** Grass with nothing on it, rows 4 to 8. */
const clearing = () =>
  run((f) => {
    for (let r = 4; r < 9; r++) for (let c = 66; c < 77; c++) delete f.st.t[key(c, r)]
  })
const building = (mode: 'place' | 'move' | 'away', k: string | null) =>
  setUi({ build: { mode, k, cat: 0 } })

beforeEach(() => {
  openScene('farm-day')
  clearing()
})

describe('laying a line', () => {
  it('joins a dragged fence, and one undo returns its pieces and wood', () => {
    run((f) => void ((f.st.decor = { fence: 2 }), (f.st.mat.wood = 85)))
    building('place', 'fence')
    const before = JSON.stringify([farm().st.decor, farm().st.mat])

    expect(press(67, 5)).toBe(true)
    slide(71, 5)
    lift()

    const made = planOf(farm(), new Set()).rows.get(5)!
    const fence = made.filter((i) => i.art.startsWith('fence/'))
    // ends reach one neighbor (east 2, west 8), the middle ones both
    expect(fence.map((i) => i.art)).toEqual([
      'fence/2',
      'fence/10',
      'fence/10',
      'fence/10',
      'fence/8',
    ])
    expect(farm().st.decor.fence ?? 0).toBe(0)
    expect(farm().st.mat.wood).toBeLessThan(85)
    expect(farm().undo).toHaveLength(1)

    run((f) => void f.undoLast())
    expect(JSON.stringify([farm().st.decor, farm().st.mat])).toBe(before)
    expect(farm().at(69, 5)).toBeFalsy()
  })

  it('puts pieces away along the drag, and a stroke that changes nothing is no undo step', () => {
    run((f) => void (f.st.t[key(68, 5)] = { o: 'path' }))
    building('away', null)
    run((f) => void (f.st.t[key(69, 5)] = { o: 'path' }))
    expect(press(68, 5)).toBe(true)
    slide(69, 5)
    lift()
    expect(farm().at(68, 5)).toBeFalsy()
    expect(farm().at(69, 5)).toBeFalsy()
    expect(farm().undo).toHaveLength(1)
    // empty grass: the finger moves the view instead
    expect(press(70, 6)).toBe(false)
    expect(farm().undo).toHaveLength(1)
  })
})

describe('the tray', () => {
  it('picks the first piece there is, and Done closes', async () => {
    run((f) => void (f.st.decor = { fence: 3 }))
    building('place', null)
    await render(<Screen />)
    expect(ui().build?.k).toBeTruthy()
    for (const name of ['Place', 'Move', 'Put away', 'Undo', 'Done', 'Paths & fences'])
      expect(screen.getByRole('button', { name })).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }))
    expect(ui().build).toBeNull()
  })

  it('shows a season’s piece only to who has one, without a price', async () => {
    const piece = (n: string) => screen.queryByRole('button', { name: `Star lantern, ${n}` })
    setUi({ build: { mode: 'place', k: 'lantern', cat: 2 } })
    await render(<Screen />)
    expect(piece('none')).toBeNull()
    await act(() => void run((f) => void (f.st.decor.starlantern = 1)))
    await fireEvent.press(piece('1 ready')!)
    await act(() => void tapAt(68.5 * TW, GY + 5.5 * TH))
    expect(farm().at(68, 5)?.o).toBe('starlantern')
    expect(screen.getByText('Star lantern: that was the last one.')).toBeTruthy()
  })

  it('never saves a piece that is in hand as gone, and Put it back returns it', async () => {
    const save = jest.fn()
    openFarm({
      state: { ...farm().st, t: { [key(68, 5)]: { o: 'bench' } } },
      clock: { now: Date.UTC(2026, 11, 23, 11), offset: 0, goals: 0, at: Date.now() },
      save,
    })
    building('move', null)
    await render(<Screen />)
    flush()
    save.mockClear()
    await act(() => void tapAt(68.5 * TW, GY + 5.5 * TH))
    expect(farm().held?.k).toBe('bench')
    flush()
    expect(save).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Put it back' }))
    expect(farm().at(68, 5)?.o).toBe('bench')
  })
})

describe('the piece in hand', () => {
  it('goes back on Undo and on a mode switch, and a screen reader can move it', async () => {
    run((f) => void (f.st.t[key(68, 5)] = { o: 'bench' }))
    building('move', null)
    await render(<Screen />)
    const pick = () => act(() => void tapAt(68.5 * TW, GY + 5.5 * TH))
    await pick()
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
    expect(farm().at(68, 5)?.o).toBe('bench')
    await pick()
    const ghost = screen.getByLabelText('Bench in hand. It fits here.')
    await fireEvent(ghost, 'accessibilityAction', { nativeEvent: { actionName: 'right' } })
    expect(farm().held!.c).toBe(69)
    await fireEvent.press(screen.getByRole('button', { name: 'Place' }))
    expect([farm().held, farm().at(68, 5)?.o]).toEqual([null, 'bench'])
  })
})

describe('placing the coop', () => {
  it('drags the ghost, and Build here orders it from Noa', async () => {
    jest.useFakeTimers()
    openScene('place-coop')
    clearing()
    await render(<Screen />)
    const { c, r } = farm().held!
    expect(press(c + 1, r + 1)).toBe(true)
    await act(() => void slide(c + 2, r + 1))
    lift()
    expect(farm().held!.c).toBe(c + 1)
    await act(() => void farm().moveHeld(c, r))
    const coins = farm().st.coins
    await fireEvent.press(screen.getByRole('button', { name: 'Build here' }))
    expect(farm().st.bl).toContainEqual({ k: 'coop', c, r, d: 0, done: 0 })
    expect(farm().st.coins).toBeLessThan(coins)
    expect(ui().build).toBeNull()
    await act(() => jest.advanceTimersByTime(500))
    expect(ui().scene?.k).toBe('story')
    jest.useRealTimers()
  })

  it('costs nothing when turned down', async () => {
    openScene('place-coop')
    await render(<Screen />)
    const coins = farm().st.coins
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))
    expect([farm().st.coins, farm().st.plan, farm().held, ui().build]).toEqual([
      coins,
      null,
      null,
      null,
    ])
  })
})

describe('a tool on a tall building', () => {
  it('works no tile behind it, by hold or by tap', () => {
    run((f) => {
      f.st.tool = 'hoe'
      f.st.bl = [{ k: 'coop', c: 68, r: 5, d: 3, done: 1 }]
    })
    const coop = spots(townOf(farm())).find((s) => s.label === 'Chicken coop')!
    // the roof stands over the row above its footprint
    const at: [number, number] = [70.5 * TW, GY + 4.5 * TH]
    expect(at[1]).toBeGreaterThan(coop.y)
    expect(farm().useful(70, 4)).toBeTruthy()

    expect(press(70, 4, at)).toBe(false)
    expect(tapGround(...at)).toBe(true)
    expect(farm().at(70, 4)).toBeFalsy()
    // beside it the tool works as before
    expect(press(74, 4, [74.5 * TW, at[1]])).toBe(true)
    lift()
    expect(farm().at(74, 4)?.s).toBe(1)
  })
})
