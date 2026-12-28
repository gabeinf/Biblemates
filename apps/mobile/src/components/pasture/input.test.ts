import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { renderHook } from '@testing-library/react-native'
import { GY, key, TH, TW } from '@biblemates/pasture'
import { lift, press, resting, slide, tapTile, useInput } from './input'
import { openScene } from '../../../test/pasture-scenes'
import { stageOf, tilesBetween } from './stage'
import { camera, farm, run, setUi, ui } from './store'
import { square } from './world/field/Square'

type Touch = { id: number; x: number; y: number }
type Event = { handlerTag: number; numberOfTouches: number; changedTouches: Touch[] }
type Hand = Record<'onTouchesDown' | 'onTouchesMove' | 'onTouchesUp', (e: Event) => void> & {
  enabled: boolean
}
let mockHand: Hand
jest.mock('react-native-gesture-handler', () => ({
  usePanGesture: (config: Hand) => (mockHand = config),
}))
/** Set to a list, it holds what the finger sends to the rules, as when the JS thread is busy. */
let mockLate: (() => void)[] | null = null
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (f: (...a: unknown[]) => void, ...a: unknown[]) =>
    mockLate ? mockLate.push(() => f(...a)) : f(...a),
}))
const catchUp = () => {
  const all = mockLate
  mockLate = null
  all?.forEach((f) => f())
}

const stage = stageOf({ width: 598, height: 1296 }, { top: 0, bottom: 0 }) // two points per design px

/** Where the middle of a tile is on the glass, in points. */
const on = (c: number, r: number, id = 1): Touch => ({
  id,
  x: ((c + 0.5) * TW - camera.x.value) * stage.u,
  y: (GY + (r + 0.5) * TH - camera.y.value) * stage.u,
})
const down = (t: Touch, n = 1) =>
  mockHand.onTouchesDown({ handlerTag: 1, numberOfTouches: n, changedTouches: [t] })
const moveTo = (t: Touch) =>
  mockHand.onTouchesMove({ handlerTag: 1, numberOfTouches: 1, changedTouches: [t] })
const up = (t: Touch) =>
  mockHand.onTouchesUp({ handlerTag: 1, numberOfTouches: 0, changedTouches: [t] })
const by = (t: Touch, dx: number, dy = 0): Touch => ({ ...t, x: t.x + dx, y: t.y + dy })
const hold = (tool: ReturnType<typeof farm>['st']['tool']) =>
  run((f) => {
    f.st.tool = tool
  })

beforeEach(() => {
  jest.useFakeTimers()
  openScene('tool-seeds') // soil and plants at 67 to 74, 4 to 6
  hold('hoe')
})
afterEach(() => {
  lift()
  jest.useRealTimers()
})

describe('a finger with a tool', () => {
  beforeEach(async () => {
    await renderHook(() => useInput(stage))
  })

  it('presses a shop only while it rests, also in a drag that moves no view', () => {
    const from = on(70, 8) // the tool has a job: the finger works and the view stays
    down(from)
    moveTo(by(from, 3))
    expect(resting.value).toBe(true)
    moveTo(by(from, 30))
    expect(resting.value).toBe(false)
    moveTo(from) // back where it landed: still a drag
    expect(resting.value).toBe(false)
    up(from)
    down(from)
    up(from)
    expect(resting.value).toBe(false)
  })

  it('works every tile a fast swipe crosses, also those between two samples', () => {
    const x = camera.x.value
    farm().st.t = {}
    down(on(70, 8))
    moveTo(on(75, 8))
    for (let c = 70; c <= 75; c++) expect(farm().at(c, 8)?.s).toBe(1)
    moveTo(on(75, 12))
    up(on(75, 12))
    for (let r = 9; r <= 12; r++) expect(farm().at(75, r)?.s).toBe(1)
    expect(camera.x.value).toBe(x) // the view stays
  })

  it('works the tiles up to where the finger lifts, though no sample told of them', () => {
    farm().st.t = {}
    down(on(70, 8))
    moveTo(on(72, 8))
    up(on(75, 8))
    for (let c = 70; c <= 75; c++) expect(farm().at(c, 8)?.s).toBe(1)
  })

  it('moves the view when the swipe starts where the tool has no job, and keeps the tool', () => {
    const x = camera.x.value,
      before = JSON.stringify(farm().st.t),
      from = on(70, 5) // a plant: nothing to hoe
    down(from)
    moveTo(by(from, 4))
    expect(camera.x.value).toBe(x) // a finger may tremble
    moveTo(by(from, 100))
    expect(camera.x.value).toBeCloseTo(x - 50)
    expect(farm().st.tool).toBe('hoe')
    expect(JSON.stringify(farm().st.t)).toBe(before)
    expect(square.value.on).toBe(false)
  })

  it('turns into scrolling where it walks off the last tree', () => {
    hold('axe')
    farm().st.t = { '70,8': { d: 'tree', hp: 4 } }
    const x = camera.x.value
    down(on(70, 8))
    expect(farm().at(70, 8)?.hp).toBe(3)
    const off = on(71, 8)
    moveTo(off)
    moveTo(by(off, -20))
    expect(camera.x.value).toBeCloseTo(x + 10)
    jest.advanceTimersByTime(1000)
    expect(farm().at(70, 8)?.hp).toBe(3) // and the axe rests
  })

  it('loses nothing of a flick that was over before the rules could answer', () => {
    farm().st.t = {}
    mockLate = []
    down(on(70, 8))
    moveTo(on(74, 8))
    up(on(74, 8))
    catchUp()
    for (let c = 70; c <= 74; c++) expect(farm().at(c, 8)?.s).toBe(1)
  })

  it('puts the square out once two fingers scroll', () => {
    down(on(70, 8))
    expect(square.value.on).toBe(true)
    const second = on(72, 9, 2)
    down(second, 2)
    moveTo(by(second, 4))
    expect(square.value.on).toBe(true)
    moveTo(by(second, 60))
    expect(square.value.on).toBe(false)
  })

  it('scrolls with two fingers, whatever the first one was doing', () => {
    const x = camera.x.value,
      second = on(72, 9, 2)
    down(on(70, 8))
    down(second, 2)
    moveTo(by(second, 60))
    expect(camera.x.value).toBeCloseTo(x - 30)
    moveTo(on(75, 8)) // the first finger works no more
    expect(farm().at(74, 8)?.s).toBeUndefined()
  })
})

describe('the rules under the finger', () => {
  it('swings every 300 ms while held on a tree, until it falls', () => {
    hold('axe')
    farm().st.t = { '70,8': { d: 'tree', hp: 4 } }
    expect(press(70, 8)).toBe(true)
    jest.advanceTimersByTime(599)
    expect(farm().at(70, 8)?.hp).toBe(2)
    jest.advanceTimersByTime(601)
    expect(farm().at(70, 8)).toBeUndefined()
    expect(farm().st.mat.wood).toBe(95)
  })

  it('does not dig behind a tall building: there the finger moves the view', () => {
    openScene('coop-inside')
    setUi({ room: null })
    run((f) => void (f.st.tool = 'hoe'))
    // the coop stands on rows 5 to 7, its roof is drawn over row 4
    const middle = (c: number, r: number): [number, number] => [(c + 0.5) * TW, GY + (r + 0.5) * TH]
    expect(farm().useful(61, 4)).toBe(true)
    expect(press(61, 4, middle(61, 4))).toBe(false)
    expect(farm().at(61, 4)).toBeUndefined()
    expect(press(67, 4, middle(67, 4))).toBe(true)
    expect(farm().at(67, 4)?.s).toBe(1)
  })

  it('explains itself once per touch', () => {
    hold('seed')
    farm().st.seeds = { wheat: 1 }
    farm().st.sel = 'wheat'
    for (const c of [70, 71, 72]) farm().st.t[key(c, 9)] = { s: 1, w: 0 }
    press(70, 9)
    slide(71, 9)
    const line = ui().line
    expect(line?.text).toBe('That packet is empty. Pick another below.')
    slide(72, 9)
    expect(ui().line).toBe(line)
  })

  it('picks what is ripe with empty hands, and leaves the rest alone', () => {
    openScene('farm-day')
    expect(press(70, 4)).toBe(true)
    slide(72, 4)
    slide(72, 8)
    expect(farm().st.bag.wheat).toBe(12)
    expect(farm().st.bag.radish).toBe(1)
    lift()
    expect(press(70, 9)).toBe(false)
  })

  it('answers a tap: the right tool for debris, a hop and a word for a growing plant', () => {
    hold('hand')
    farm().st.t['70,9'] = { d: 'stump', hp: 3 }
    expect(tapTile(70.5 * TW, GY + 9.5 * TH)).toBe(true)
    expect(farm().st.tool).toBe('axe')
    hold('hand')
    tapTile(70.5 * TW, GY + 4.5 * TH)
    expect(ui().line?.text).toMatch(/^Wheat: .* more night/)
    expect(tapTile(70.5 * TW, GY + 2.5 * TH)).toBe(false) // the road
  })

  it('leaves the ground to build mode, and shuts the tool menu', () => {
    setUi({ rail: true })
    press(70, 9)
    expect(ui().rail).toBe(false)
    lift()
    setUi({ build: { mode: 'place', k: null, cat: 0 } })
    expect(press(71, 9)).toBe(false)
    expect(tapTile(71.5 * TW, GY + 9.5 * TH)).toBe(false)
  })
})

it('goes from tile to tile without a gap', () => {
  expect(tilesBetween([1, 1], [4, 2])).toEqual([
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 2],
  ])
  expect(tilesBetween([3, 3], [3, 1])).toEqual([
    [3, 3],
    [3, 2],
    [3, 1],
  ])
})
