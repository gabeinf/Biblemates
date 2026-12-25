import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, render, screen } from '@testing-library/react-native'
import { fresh, type Gift, type PastureSave } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { farm, mark, openFarm, setClock, setUi, ui } from '../store'
import { Gifts } from './Gifts'

let mockReduce = false
jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../../../jest.reanimated',
  )
  return { ...reanimatedStub(), useReducedMotion: () => mockReduce }
})
jest.mock('react-native-worklets', () => ({ scheduleOnRN: () => undefined }))

const NOON = Date.UTC(2026, 11, 23, 12)
const G: Gift[] = [
  { id: 'crate:x:1', from: 'quest', c: { mixed: 2 } },
  { id: 'goal:x:love', from: 'goal', c: { mixed: 1 } },
]
const saves: PastureSave[] = []
const open = () =>
  openFarm({
    state: { ...fresh(20810), intro: 1, barn: 1, g: 99 },
    clock: { now: NOON, offset: 0, goals: 0, at: Date.now(), gifts: G },
    save: (s) => void saves.push(s),
  })
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms))
const flying = () => screen.queryAllByTestId('flight', { includeHiddenElements: true })

beforeAll(loadSkia)
beforeEach(() => {
  jest.useFakeTimers({ now: NOON })
  mockReduce = false
  saves.length = 0
  mark('tool', { x: 229, y: 200, w: 62, h: 66 })
})
afterEach(() => {
  jest.useRealTimers()
})

describe('gifts landing', () => {
  it('fly into the bag one kind after another, each saved once', async () => {
    open()
    await render(<Gifts focused />)
    expect(flying()).toHaveLength(0)
    await wait(800)
    expect(flying()).toHaveLength(2)
    expect(ui().line?.text).toBe('From your quests: 2 mixed seeds.')
    await wait(4700)
    await wait(800)
    expect(ui().line?.text).toBe('From your goals: 1 mixed seed.')
    await wait(20_000)
    expect(farm().st.seeds.mixed).toBe(3)
    expect(saves.flatMap((s) => s.ev)).toHaveLength(2)
  })

  it('wait on another tab, and for a sheet to close; leaving in between loses nothing', async () => {
    open()
    const view = await render(<Gifts focused={false} />)
    await wait(5000)
    expect(farm().st.seeds.mixed).toBeUndefined()
    await view.rerender(<Gifts focused />)
    await wait(300)
    await act(async () => setUi({ sheet: { k: 'bag' } }))
    await wait(5000)
    expect(farm().st.seeds.mixed).toBeUndefined()
    await act(async () => setUi({ sheet: null }))
    await wait(300)
    await view.unmount()
    await wait(5000)
    expect(farm().st.seeds.mixed).toBeUndefined()
    expect(ui().locked).toBe(false)
    await render(<Gifts focused />)
    await wait(800)
    expect(farm().st.seeds.mixed).toBe(2)
  })

  it('land in a pasture that is open already, as soon as the server tells of them', async () => {
    const clock = { now: NOON, offset: 0, goals: 0, at: Date.now() }
    openFarm({
      state: { ...fresh(20810), intro: 1, barn: 1, g: 99 },
      clock: { ...clock, gifts: [] },
    })
    await render(<Gifts focused />)
    await wait(3000)
    await act(async () => setClock({ ...clock, now: NOON + 3000, at: Date.now(), gifts: [G[1]] }))
    await wait(800)
    expect(farm().st.seeds.mixed).toBe(1)
    expect(ui().line?.text).toBe('From your goals: 1 mixed seed.')
  })

  it('go first; then Barnaby mentions the one at Tabitha’s, once', async () => {
    openFarm({
      state: { ...fresh(20810), intro: 1, barn: 1, g: 99 },
      clock: {
        now: NOON,
        offset: 0,
        goals: 0,
        at: Date.now(),
        gifts: [G[1]],
        clothes: { have: ['wool:cream'], free: true },
      },
    })
    await render(<Gifts focused />)
    await wait(800)
    expect(ui().line?.text).toBe('From your goals: 1 mixed seed.')
    await wait(4700)
    await wait(800)
    expect(ui().line?.text).toMatch(/^Barnaby: “Tabitha/)
    await wait(6000)
    await wait(5000)
    expect(ui().line).toBeNull()
  })

  it('with reduced motion nothing flies, and the message still says it', async () => {
    mockReduce = true
    open()
    await render(<Gifts focused />)
    await wait(800)
    expect(flying()).toHaveLength(0)
    expect(ui().line?.text).toBe('From your quests: 2 mixed seeds.')
  })
})
