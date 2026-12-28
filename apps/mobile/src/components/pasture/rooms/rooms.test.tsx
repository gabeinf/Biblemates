import { afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh, PA, type State } from '@biblemates/pasture'
import { loadSkia } from '../../../../jest.skia'
import { farm, openFarm, say, setClock, setUi, ui } from '../store'
import { CoopRoom } from './CoopRoom'
import { HouseRoom, wideOpen } from './HouseRoom'

jest.mock('react-native-reanimated', () => {
  const stub = jest.requireActual<typeof import('../../../../jest.reanimated')>(
    '../../../../jest.reanimated',
  )
  const entering = { duration: () => undefined }
  return { ...stub.reanimatedStub(), FadeInDown: entering, FadeOut: entering }
})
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
      hens: [
        { id: 1, c: 'white', n: 'Dot' },
        { id: 2, c: 'ginger', n: 'Ginger' },
      ],
      bag: {},
      seeds: {},
      ...more,
    },
    clock: { now: NOW, offset: 0, goals: 0, at: Date.now() },
  })
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

beforeAll(loadSkia)
afterEach(() => {
  jest.useRealTimers()
})

describe('the light indoors', () => {
  it.each([
    ['the house', HouseRoom],
    ['the coop', CoopRoom],
  ])('%s left open overnight wakes to the morning', async (_name, Room) => {
    jest.useFakeTimers()
    const inside = jest.spyOn(PA, 'inside')
    const night = () => (inside.mock.lastCall![0] as { night: number }).night
    open()
    setClock({ now: Date.UTC(2026, 11, 23, 23), offset: 0, goals: 0, at: Date.now() })
    await render(<Room />)
    expect(night()).toBe(1)
    // the phone comes back at 9: the server's clock says so
    await act(() =>
      setClock({ now: Date.UTC(2026, 11, 24, 9), offset: 0, goals: 0, at: Date.now() }),
    )
    expect(night()).toBe(0)
    inside.mockRestore()
  })
})

describe('the coop', () => {
  it('says so when there is nothing to feed them', async () => {
    open()
    await render(<CoopRoom />)
    await press('Feed the hens')
    expect(screen.getByText(/Nothing to feed them/)).toBeTruthy()
    expect(farm().st.fed).toEqual({})
  })

  it('feeds as many as the food reaches', async () => {
    open({ bag: { wheat: 1 } })
    await render(<CoopRoom />)
    await press('Feed the hens')
    expect(screen.getByText(/Enough for 1\./)).toBeTruthy()
    expect(Object.keys(farm().st.fed)).toEqual(['1'])
  })

  it('takes an egg from its nest once', async () => {
    jest.useFakeTimers()
    open({ eggs: { 1: 1 } })
    await render(<CoopRoom />)
    await press('Dot’s nest, one egg')
    expect(farm().st.bag.egg).toBe(1)
    expect(screen.getByText(/From Dot, still warm/)).toBeTruthy()
    await press('Dot’s nest')
    expect(farm().st.bag.egg).toBe(1)
  })

  it('an egg on its way still arrives when night falls in between', async () => {
    jest.useFakeTimers()
    open({ eggs: { 1: 1 } })
    await render(<CoopRoom />)
    await press('Dot’s nest, one egg')
    const flying = () => screen.queryAllByText('+1', { includeHiddenElements: true })
    expect(flying()).toHaveLength(1)
    await act(() =>
      setClock({ now: Date.UTC(2026, 11, 23, 20, 1), offset: 0, goals: 0, at: Date.now() }),
    )
    await act(() => jest.advanceTimersByTime(1200))
    expect(flying()).toHaveLength(0)
  })

  it('opens a talk with a hen once a day, then says hello', async () => {
    open()
    await render(<CoopRoom />)
    await press('Talk to Dot')
    expect(ui().scene).toMatchObject({ k: 'talk', who: 'Hen', name: 'Dot', color: 'white' })
    await act(() => setUi({ scene: null }))
    await press('Talk to Dot')
    expect(ui().scene).toBeNull()
  })
})

describe('the house', () => {
  it('drops an old message for what was tapped, and hides under a sheet', async () => {
    open()
    await render(<HouseRoom />)
    await act(() => say('An old message.'))
    await press('The bookshelf')
    expect(screen.queryByText('An old message.')).toBeNull()
    expect(screen.getByText('Psalm 119:105, KJV')).toBeTruthy()
    await act(() => setUi({ sheet: { k: 'eat' } }))
    expect(screen.queryByRole('button', { name: 'The bookshelf' })).toBeNull()
  })

  it('opens the closet from the wardrobe, which overlaps nothing', async () => {
    open()
    setUi({ room: 'house' })
    await render(<HouseRoom />)
    jest.useFakeTimers()
    await press('Your wardrobe')
    await press('The bookshelf') // nothing else answers meanwhile
    await press('Outside')
    await act(() => jest.advanceTimersByTime(0))
    expect(screen.queryByText('Psalm 119:105, KJV')).toBeNull()
    expect(ui()).toMatchObject({ way: 'wardrobe', locked: true, sheet: null })
    await act(() => jest.advanceTimersByTime(400))
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' }, way: null, locked: false })
    expect(farm().st.look.closet).toBe(1) // no twinkle any more
    type Box = [string, string, number, number, number, number]
    const things = PA.HOMEB as Box[]
    const [, , x, y, w, h] = things.find(([id]) => id === 'closet')!
    for (const [id, , a, b, c, d] of things)
      if (id !== 'closet')
        expect([id, x < a + c && a < x + w && y < b + d && b < y + h]).toEqual([id, false])
  })

  it('has a wardrobe whose doors really open', () => {
    const shut = PA.BP.closet(0) as string
    const open = wideOpen(shut)
    expect(open).not.toBe(shut)
    expect(open).not.toContain('M6 13H24') // the shut doors
    expect(open).toContain('M6 67H42') // the drawer
  })

  it('answers with a verse, changes the quilt the second time and opens the food from the table', async () => {
    open({ bread: 1 })
    await render(<HouseRoom />)
    await press('Your bed')
    expect(screen.getByText('Psalm 4:8, KJV')).toBeTruthy()
    expect(farm().st.hm.bed).toBeUndefined()
    await press('Your bed')
    expect(farm().st.hm.bed).toBe(1)
    await press('The table')
    await press('Sit and eat')
    expect(ui().sheet).toEqual({ k: 'eat' })
  })
})
