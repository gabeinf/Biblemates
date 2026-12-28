import type { ReactElement } from 'react'
import { AccessibilityInfo } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh, type State } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { farm, openFarm, setUi, ui } from '../store'
import { BagSheet } from './BagSheet'
import { BoxSheet } from './BoxSheet'
import { EatSheet } from './EatSheet'
import { RebuildSheet } from './RebuildSheet'

jest.mock('../../ui/OutlinedTitle', () => ({ OutlinedTitle: () => null }))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }),
}))

const NOW = Date.UTC(2026, 11, 23, 11)
const open = (more: Partial<State> = {}) =>
  openFarm({
    state: {
      ...fresh(Math.floor((NOW / 1000 - 6 * 3600) / 86400)),
      intro: 1,
      barn: 1,
      wellok: 1,
      g: 99,
      own: { axe: 1, hoe: 1, seed: 1, build: 1 },
      ...more,
    },
    clock: { now: NOW, offset: 0, goals: 0, at: Date.now() },
  })
const show = async (sheet: ReactElement) => {
  setUi({ sheet: { k: 'box' } }) // anything open, so that closing is seen
  await render(sheet)
}
const press = (name: string | RegExp, role: 'button' | 'tab' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name }))

beforeAll(loadSkia)
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

describe('market box', () => {
  it('steps crops in and out, then takes everything', async () => {
    open({ bag: { wheat: 2 }, box: { radish: 1 } })
    await show(<BoxSheet open />)
    await press('Put in Wheat')
    expect(farm().st.box).toEqual({ radish: 1, wheat: 1 })
    await press('Take out Radish')
    expect(farm().st.bag).toEqual({ wheat: 1, radish: 1 })
    await press('Put everything in')
    expect(farm().st.bag).toEqual({})
    await press(/Tonight’s haul, \d+ coins/)
    expect(ui().sheet).toBeNull()
    expect(screen.getByText(/in \d+h \d+m\./)).toBeTruthy()
  })
})

describe('bag', () => {
  it('filters by tab, keeps 24 slots, and boxes a crop', async () => {
    open({ bag: { carrot: 4 }, seeds: { wheat: 3 } })
    await show(<BagSheet open />)
    expect(screen.getAllByTestId('bag-empty-slot').length).toBeGreaterThanOrEqual(18)
    await press('Harvest', 'tab')
    expect(screen.getByRole('tab', { name: 'Harvest' })).toBeSelected()
    expect(screen.getByRole('button', { name: 'Carrot, 4' })).toBeSelected()
    expect(screen.queryByRole('button', { name: 'Wheat seeds, 3' })).toBeNull()
    await press('Box 1')
    expect(farm().st.box).toEqual({ carrot: 1 })
    expect(screen.getByText('1 in the box, sells at dawn')).toBeTruthy()
    await press('Box all 3')
    expect(farm().st.box).toEqual({ carrot: 4 })
    expect(screen.getByText('Nothing picked yet')).toBeTruthy()
  })

  it('sorts, and puts a seed in the hand and away again', async () => {
    open({ seeds: { wheat: 3, carrot: 9 } })
    await show(<BagSheet open />)
    await press('Sort: Type')
    expect(screen.getByRole('button', { name: 'Sort: Most' })).toBeTruthy()
    await press('Carrot seeds, 9')
    await press('Take out to plant')
    expect(farm().st).toMatchObject({ tool: 'seed', sel: 'carrot' })
    expect(ui().sheet).toBeNull()
    await press('Put away')
    expect(farm().st.tool).toBe('hand')
  })

  it('boxes the whole harvest at once', async () => {
    open({ bag: { carrot: 4, wheat: 1 } })
    await show(<BagSheet open tab={2} />)
    await press(/Box everything/)
    expect(farm().st.bag).toEqual({})
    expect(ui().sheet).toBeNull()
  })

  it('takes a decoration into build mode', async () => {
    open({ decor: { flowers: 2 } })
    await show(<BagSheet open tab={3} />)
    await press('Take out to place')
    expect(ui().build).toMatchObject({ mode: 'place', k: 'flowers' })
  })
})

describe('what is new in the bag', () => {
  const names = () =>
    screen
      .getAllByRole('button')
      .map((b) => b.props.accessibilityLabel as string)
      .filter((n) => /, \d+/.test(n))

  it('comes first, marked until the bag is closed, and opening clears the number', async () => {
    open({ seeds: { wheat: 3, carrot: 1 }, bag: { radish: 1 }, news: { 'crop:radish': 1 } })
    setUi({ sheet: { k: 'bag' } })
    const { rerender } = await render(<BagSheet open />)
    expect(names()[0]).toBe('Radish, 1, new')
    expect(names()).toHaveLength(3)
    expect(screen.getAllByText('New')).toHaveLength(1)
    expect(farm().newCount()).toBe(0)
    await press('Sort: Type')
    expect(names()[0]).toBe('Radish, 1, new')
    await rerender(<BagSheet open={false} />)
    await rerender(<BagSheet open />)
    expect(screen.queryByText('New')).toBeNull()
  })

  it('is never behind the tab the bag was left on', async () => {
    open({ seeds: { wheat: 3 } })
    setUi({ sheet: { k: 'bag' } })
    const { rerender } = await render(<BagSheet open />)
    await press('Tools', 'tab')
    await rerender(<BagSheet open={false} />)
    await act(async () => void (farm().st.news = { 'seed:wheat': 3 }))
    await rerender(<BagSheet open />)
    expect(screen.getByRole('tab', { name: 'All' })).toBeSelected()
    expect(names()).toEqual(['Wheat seeds, 3, new'])
  })
})

describe('food', () => {
  it('says so when a full player tries to eat from the bag', async () => {
    const heard = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    open({ en: 100, bread: 1 })
    await show(<BagSheet open tab={2} />)
    await press('Eat · +30 energy')
    expect(screen.getByText('You are already full of energy')).toBeTruthy()
    expect(heard).toHaveBeenCalledWith('You are already full of energy')
    expect(farm().st.bread).toBe(1)
  })

  it('eats, and only says good night on rest', async () => {
    open({ en: 10, bread: 1 })
    await show(<EatSheet open />)
    await press(/Eat Hattie’s bread/)
    expect(farm().st).toMatchObject({ en: 40, bread: 0 })
    const day = farm().st.day
    await press('Rest until morning')
    expect(ui().sheet).toBeNull()
    expect(ui().line?.text).toMatch(/^Good night\. Morning comes in \d+h/)
    expect(farm().st.day).toBe(day)
  })
})

describe('rebuild', () => {
  const ruined = () => ({ barn: 0, g: 2, own: { axe: 1 }, mat: { wood: 60, stone: 30 } })

  it('waits for enough wood and stone', async () => {
    open({ ...ruined(), mat: { wood: 3 } })
    await show(<RebuildSheet open what="barn" />)
    expect(screen.getByRole('button', { name: 'Keep gathering' })).toBeDisabled()
    expect(screen.getByLabelText('Wood, 3 of 50')).toBeTruthy()
  })

  it.each([
    ['barn', 'Rebuild it', 'barn', { wood: 10, stone: 5 }],
    ['well', 'Fix it', 'wellok', { wood: 50, stone: 20 }],
  ] as const)(
    'hammers, pays once it stands, then tells the story: %s',
    async (what, go, flag, left) => {
      jest.useFakeTimers()
      open({ ...ruined(), wellok: 0 })
      await show(<RebuildSheet open what={what} />)
      await press(go)
      expect(ui()).toMatchObject({ locked: true, sheet: null })
      expect(screen.getByTestId('works', { includeHiddenElements: true })).toBeTruthy()
      expect(farm().st.mat).toEqual({ wood: 60, stone: 30 })
      await act(() => jest.advanceTimersByTimeAsync(1900))
      expect(farm().st[flag]).toBe(1)
      expect(farm().st.mat).toEqual(left)
      await act(() => jest.advanceTimersByTimeAsync(1500))
      expect(ui()).toMatchObject({ locked: false, scene: { k: 'story' } })
    },
  )

  it('leaves a farm that was loaded again alone', async () => {
    jest.useFakeTimers()
    open(ruined())
    await show(<RebuildSheet open what="barn" />)
    await press('Rebuild it')
    await act(async () => open({ ...ruined(), barn: 1 }))
    await act(() => jest.advanceTimersByTimeAsync(5000))
    expect(farm().st.mat).toEqual({ wood: 60, stone: 30 })
    expect(ui().scene).toBeNull()
  })

  it('builds without the show when motion is reduced', async () => {
    jest.useFakeTimers()
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true)
    open(ruined())
    await show(<RebuildSheet open what="barn" />)
    await press('Rebuild it')
    expect(screen.queryByTestId('works', { includeHiddenElements: true })).toBeNull()
    await act(() => jest.advanceTimersByTimeAsync(500))
    expect(farm().st.barn).toBe(1)
    expect(ui().scene).toMatchObject({ k: 'story' })
  })

  it('costs nothing if it is left halfway', async () => {
    jest.useFakeTimers()
    open(ruined())
    await show(<RebuildSheet open what="barn" />)
    await press('Rebuild it')
    await screen.unmount()
    expect(ui().locked).toBe(false)
    expect(farm().st).toMatchObject({ barn: 0, mat: { wood: 60, stone: 30 } })
  })
})
