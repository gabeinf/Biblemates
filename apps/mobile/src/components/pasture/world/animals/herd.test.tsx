import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh } from '@biblemates/pasture'
import { stageOf } from '../../stage'
import { clock, endScene, farm, openFarm, ui } from '../../store'
import { AnimalLabels } from './AnimalLabels'
import { animalAt, step, sync, walkers, whereIs } from './herd'

const stage = stageOf({ width: 393, height: 852 }, { top: 59, bottom: 34 })
const open = (hour: number) => {
  const now = Date.UTC(2026, 11, 23, hour)
  openFarm({
    state: {
      ...fresh(Math.floor((now / 1000 - 6 * 3600) / 86400)),
      intro: 1,
      barn: 1,
      wellok: 1,
      g: 99,
      ch: 2,
    },
    clock: { now, offset: 0, goals: 0, at: Date.now() },
  })
  clock.value = 0
  sync()
}
afterEach(() => void jest.useRealTimers())

describe('the animals out', () => {
  it('talks once a farm day, then says hello', async () => {
    jest.useFakeTimers()
    open(11)
    await render(<AnimalLabels stage={stage} />)
    const clover = () => screen.getByRole('button', { name: 'Talk to Clover' })
    await act(() => fireEvent(clover(), 'accessibilityTap'))
    expect(ui().scene).toMatchObject({ k: 'talk', who: 'Clover' })
    await act(() => endScene())
    await act(() => fireEvent(clover(), 'accessibilityTap'))
    expect(ui().scene).toBeNull()
    expect(screen.getByText(/./)).toBeTruthy()
    await act(() => jest.advanceTimersByTime(2200))
    expect(screen.queryByText(/./)).toBeNull()
  })

  it('has a button for everyone in the place shown', async () => {
    open(11)
    await render(<AnimalLabels stage={stage} />)
    // six sheep and the duck on the farm in chapter 2; Barnaby and the townsfolk are in town
    expect(screen.getAllByRole('button')).toHaveLength(7)
  })

  it('walks after a while, can be tapped a little outside itself, and stands with reduced motion', () => {
    open(11)
    const spot = () => walkers().map((w) => whereIs(w))
    const start = spot()
    clock.value = 20_000
    step(true)
    expect(spot()).toEqual(start)
    step(false, () => 0)
    clock.value = 30_000
    expect(spot()).not.toEqual(start)
    const w = walkers()[1],
      at = whereIs(w)
    expect(animalAt(at.x - 5, at.y - 7)).toBeDefined()
    expect(animalAt(-500, -500)).toBeUndefined()
  })

  it('gets off a tile that was tilled or built over', () => {
    open(11)
    const sheep = () => walkers().find((w) => w.name === 'Clover')!
    const { c, r } = sheep(),
      st = farm().st
    for (let x = c - 1; x <= c + 1; x++)
      for (let y = r - 1; y <= r + 1; y++) st.t[`${x},${y}`] = { s: 1, w: 0 }
    clock.value = 20_000
    step(false, () => 0)
    expect(sheep().ok(sheep().c, sheep().r)).toBe(true)
    st.t[`${sheep().c},${sheep().r}`] = { s: 1, w: 0 }
    sync()
    expect(sheep().ok(sheep().c, sheep().r)).toBe(true)
  })

  it('lies down at night', () => {
    open(23)
    step(false)
    expect(walkers().filter((w) => w.of && w.mode !== 'zz')).toHaveLength(1)
  })
})
