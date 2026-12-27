// Screen test for the Pasture tab. Lives outside app/ so expo-router doesn't treat it as a route.
import type { ComponentProps } from 'react'
import { AppState, BackHandler, Platform, StyleSheet } from 'react-native'
import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh } from '@biblemates/pasture'
import { loadSkia } from '../../jest.skia'
import Pasture from '../app/(main)/(tabs)/pasture'
import { close, endScene, farm, run, setUi, testFarm, time, ui } from '../components/pasture/store'
import { noteClothes, owns } from '../lib/closet'
import { getMyLook, setMyLook } from '../lib/look-store'
import { bindRewards, getRewardState, setBag } from '../lib/rewards'
import { DEFAULT_LOOK } from '../lib/sheepLook'
import { AppTabBar } from '../components/ui/AppTabBar'
import { warmFarm } from '../hooks/use-pasture'

const NOON = Date.parse('2026-12-23T12:00:00Z')
let mockParams: { scene?: string; open?: string } = {}
const mockNavigate = jest.fn()
const mockSetParams = jest.fn((p: object) => void Object.assign(mockParams, p))
let mockFocused = true
const mockOpen = jest.fn<() => Promise<unknown>>()
const mockCommit = jest.fn<(rev: number, state: object, ev: object[]) => Promise<unknown>>()
const mockStored: Record<string, string> = {}

const mockNavigation = {
  getParent: () => undefined,
  setParams: (p: object) => mockSetParams(p),
}
const mockRouter = { navigate: (to: string) => mockNavigate(to) }

jest.mock('expo-router', () => ({
  useIsFocused: () => mockFocused,
  useLocalSearchParams: () => mockParams,
  useNavigation: () => mockNavigation,
  useRouter: () => mockRouter,
}))
jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../jest.reanimated',
  )
  return {
    ...reanimatedStub(),
    FadeIn: { duration: () => undefined },
    useAnimatedStyle: (style: () => object) => style(),
  }
})
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('../hooks/use-auth-context', () => ({ useUserId: () => 'u1' }))
jest.mock('../hooks/use-quest-state', () => ({ useQuestBadge: () => 0 }))
jest.mock('../services/pasture', () => ({
  openPasture: () => mockOpen(),
  commitPasture: (...a: [number, object, object[]]) => mockCommit(...a),
  isPastureRefusal: () => false,
}))
jest.mock('../lib/pasture-storage', () => ({
  readFarm: (id: string) => mockStored[id] ?? null,
  writeFarm: (id: string, v: string) => void (mockStored[id] = v),
}))
jest.mock('react-native-gesture-handler', () => ({
  usePanGesture: (c: object) => c,
  GestureDetector: ({ children }: { children: unknown }) => children,
}))
jest.mock('../components/ui/LambView', () => ({ LambView: () => null }))

const day = Math.floor((NOON / 1000 - 6 * 3600) / 86400)
const server = (more: object = {}) => ({
  ok: true,
  rev: 3,
  state: { ...fresh(day), intro: 1, barn: 1, wellok: 1, g: 99, own: { axe: 1 }, ...more },
  now: NOON,
  offset: 0,
  goals: 0,
})
const Bar = () => {
  const names = ['pasture', 'quests', 'today', 'circle', 'study']
  const props = {
    state: { index: 0, routes: names.map((name) => ({ key: name, name })) },
    emitter: { emit: () => ({ defaultPrevented: false }) },
    navigateToTab: () => undefined,
    insets: { top: 0, bottom: 34, left: 0, right: 0 },
  }
  return <AppTabBar {...(props as unknown as ComponentProps<typeof AppTabBar>)} />
}
const Tab = () => (
  <>
    <Pasture />
    <Bar />
  </>
)
const bar = () => screen.getByTestId('tab-bar', { includeHiddenElements: true })
/** Long enough for the whole way from the farm to the open closet. */
const arrive = () => act(async () => void (await new Promise((ok) => setTimeout(ok, 1900))))
const settle = () => act(async () => void (await new Promise((ok) => setTimeout(ok, 30))))

beforeAll(loadSkia)
beforeEach(() => {
  mockParams = {}
  mockFocused = true
  mockNavigate.mockClear()
  mockSetParams.mockClear()
  setMyLook(DEFAULT_LOOK)
  for (const k in mockStored) delete mockStored[k]
  mockOpen.mockReset().mockResolvedValue(server())
  mockCommit.mockReset().mockResolvedValue({ ...server(), rev: 4 })
})

describe('Pasture tab', () => {
  it('opens the player’s farm from the server and keeps it on the device', async () => {
    await render(<Tab />)
    expect(screen.getByTestId('pasture-wait')).toBeTruthy()
    await settle()
    expect(screen.getByTestId('pasture-world')).toBeTruthy()
    expect(farm().st.g).toBe(99)
    expect(JSON.parse(mockStored.u1).rev).toBe(3)
  })

  it('tells the other tabs what it holds on leaving, but not from a copy the server has not confirmed', async () => {
    bindRewards('u1')
    setBag('u1', { mixed: 5, farm: null, week: null })
    const { state, ...clock } = server({ seeds: { mixed: 4 } })
    mockStored.u1 = JSON.stringify({
      rev: 3,
      state,
      ev: [],
      dirty: false,
      clock: { ...clock, at: Date.now() },
    })
    mockOpen.mockReturnValue(new Promise(() => undefined)) // no answer yet
    const early = await render(<Tab />)
    await settle()
    mockFocused = false
    await early.rerender(<Tab />)
    expect(getRewardState().bag?.mixed).toBe(5)
    mockOpen.mockResolvedValue(server({ seeds: { mixed: 4 } }))
    mockFocused = true
    await early.rerender(<Tab />)
    await settle()
    mockFocused = false
    await early.rerender(<Tab />)
    expect(getRewardState().bag?.mixed).toBe(4)
    bindRewards(null)
  })

  it('offers a retry when there is neither a server nor a copy', async () => {
    mockOpen.mockRejectedValueOnce(new Error('offline'))
    await render(<Tab />)
    await settle()
    await fireEvent.press(screen.getByText('Try again'))
    await settle()
    expect(screen.getByTestId('pasture-world')).toBeTruthy()
  })

  it('plays on from the device copy without a connection', async () => {
    const { state, ...clock } = server({ coins: 77 })
    mockStored.u1 = JSON.stringify({
      rev: 3,
      state,
      ev: [],
      dirty: false,
      clock: { ...clock, at: Date.now() },
    })
    mockOpen.mockRejectedValue(new Error('offline'))
    await render(<Tab />)
    await settle()
    expect(farm().st.coins).toBe(77)
  })

  it('shows the farm of last time in the first frame, then the one that moved on elsewhere', async () => {
    const { state, ...clock } = server({ coins: 77 })
    mockStored.u1 = JSON.stringify({
      rev: 3,
      state,
      ev: [],
      dirty: false,
      clock: { ...clock, at: Date.now() },
    })
    let answer: (v: unknown) => void = () => undefined
    mockOpen.mockReturnValue(new Promise((ok) => (answer = ok)))
    await render(<Tab />)
    expect(screen.queryByTestId('pasture-wait')).toBeNull()
    expect(screen.getByTestId('pasture-world')).toBeTruthy()
    expect(farm().st.coins).toBe(77)
    await settle()
    expect(mockOpen).toHaveBeenCalledTimes(1)
    await act(async () => answer({ ...server({ coins: 90 }), rev: 5 }))
    expect(farm().st.coins).toBe(90)
  })

  it('is put on the device before the first visit, never over a copy that is there', async () => {
    await warmFarm('u1')
    expect(JSON.parse(mockStored.u1).state.g).toBe(99)
    mockStored.u1 = 'unsent play'
    await warmFarm('u1')
    expect(mockStored.u1).toBe('unsent play')
    expect(mockOpen).toHaveBeenCalledTimes(1)
  })

  it('plays a dawn that has passed as soon as the player is back, even offline', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener')
    listen.mockClear()
    await render(<Tab />)
    await settle()
    expect(ui().scene).toBeNull()
    mockOpen.mockRejectedValue(new Error('offline'))
    const tomorrow = Date.now() + 86_400_000
    const now = jest.spyOn(Date, 'now').mockImplementation(() => tomorrow)
    const heard = listen.mock.calls.filter(([type]) => type === 'change')
    await act(async () => heard.forEach(([, back]) => back('active')))
    await settle()
    now.mockRestore()
    expect(ui().scene).toEqual({ k: 'night' })
  })

  it('floats the tab bar over the world, slides it away under a sheet, and darkens it late', async () => {
    await render(<Tab />)
    await settle()
    expect(StyleSheet.flatten(bar().props.style)).toMatchObject({ position: 'absolute', bottom: 0 })
    expect(bar().props.pointerEvents).toBe('auto')
    await act(async () => setUi({ sheet: { k: 'box' } }))
    expect(bar().props.pointerEvents).toBe('none')
    await act(async () => close('sheet'))
    expect(bar().props.pointerEvents).toBe('auto')
    await act(async () => setUi({ phase: 'late' }))
    expect(StyleSheet.flatten(bar().props.style).backgroundColor).toBe('#2E4740F2')
  })

  it('lets a player who never saved a look dye the wool, and keeps the color the sheep had', async () => {
    const clothes = { have: [], free: true }
    mockOpen.mockResolvedValue({ ...server({ coins: 900 }), clothes })
    mockCommit.mockResolvedValue({
      ...server(),
      rev: 4,
      clothes: { have: ['wool:cream', 'wool:butter'], free: true },
    })
    await render(<Tab />)
    await settle()
    expect(farm().wear('wool:cream')).toMatchObject({ owned: true }) // not sold to them
    await act(async () => void run((f) => f.buyWear('wool:butter')))
    expect(getMyLook().wool).toBe('cream') // a dye does not put itself on
    expect([owns('wool', 'cream'), owns('wool', 'butter')]).toEqual([true, true])
    await act(async () => void (await new Promise((ok) => setTimeout(ok, 800))))
    expect(mockCommit).toHaveBeenCalledTimes(1)
    expect(getMyLook().wool).toBe('cream')
    expect([owns('wool', 'cream'), owns('wool', 'mint')]).toEqual([true, false])
    noteClothes(null)
  })

  it('takes a dye off again that the other phone was too fast for, coins and all', async () => {
    const clothes = { have: [], free: true }
    mockOpen.mockResolvedValue({ ...server({ coins: 900 }), clothes })
    mockCommit.mockResolvedValue({ ...server({ coins: 900 }), ok: false, rev: 9, clothes })
    await render(<Tab />)
    await settle()
    await act(async () => {
      run((f) => f.buyWear('wool:butter'))
      setMyLook({ ...getMyLook(), wool: 'butter' }) // "Wear it now"
    })
    expect(farm().st.coins).toBe(500)
    await act(async () => void (await new Promise((ok) => setTimeout(ok, 800))))
    expect(farm().st.coins).toBe(900)
    expect(farm().clothes?.have).toEqual(['wool:cream'])
    expect(getMyLook().wool).toBe('cream')
    expect(owns('wool', 'butter')).toBe(false)
    expect(ui().line?.text).toBe('That did not go through. Tabitha still has it.')
    noteClothes(null)
  })

  it('keeps the hour the player last saw on the device: a look sends nothing', async () => {
    const { rerender } = await render(<Tab />)
    await settle()
    mockFocused = false
    await rerender(<Tab />)
    await settle()
    expect(mockCommit).not.toHaveBeenCalled()
    const copy = () =>
      JSON.parse(mockStored.u1) as { rev: number; dirty: boolean; state: { saw: number } }
    expect(copy()).toMatchObject({ rev: 3, dirty: false })
    expect(copy().state.saw).toBeCloseTo(NOON / 3600e3, 1)
    // the server's farm has not moved on: the note is still there after the next visit
    mockFocused = true
    await rerender(<Tab />)
    await settle()
    expect((farm().st as unknown as { saw: number }).saw).toBeCloseTo(NOON / 3600e3, 1)
    expect(copy().state.saw).toBeCloseTo(NOON / 3600e3, 1)
    expect(mockCommit).not.toHaveBeenCalled()
  })

  it('sends nothing of a test farm, and has the real one back when the tab is left', async () => {
    bindRewards('u1')
    setBag('u1', { mixed: 5, farm: null, week: null })
    mockOpen.mockResolvedValue(server({ coins: 77, seeds: { mixed: 4 } }))
    const { rerender } = await render(<Tab />)
    await settle()
    await act(async () => {
      testFarm(time() + 48)
      run((f) => void Object.assign(f.st, { coins: 5, seeds: { mixed: 99 } }))
    })
    mockFocused = false
    await rerender(<Tab />)
    await settle()
    expect(farm().st).toMatchObject({ coins: 77, fd: day })
    expect(getRewardState().bag?.mixed).toBe(4)
    expect(mockCommit).not.toHaveBeenCalled()
    expect(JSON.parse(mockStored.u1).state).toMatchObject({ coins: 77, fd: day })
    bindRewards(null)
  })

  it('gives the bar back when the tab is left', async () => {
    const { rerender } = await render(<Tab />)
    await settle()
    await act(async () => setUi({ sheet: { k: 'box' } }))
    mockFocused = false
    await rerender(<Tab />)
    expect(bar().props.pointerEvents).toBe('auto')
  })
})

describe('?open=closet', () => {
  const byItself = [['/today'], ['/sheep-creator']]
  beforeEach(() => void (mockParams = { open: 'closet' }))

  it('waits for the farm, opens the closet at home once, and leaves the player in the house', async () => {
    let answer: (v: unknown) => void = () => undefined
    mockOpen.mockReturnValue(new Promise((ok) => (answer = ok)))
    const { rerender } = await render(<Tab />)
    expect(screen.getByTestId('pasture-wait')).toBeTruthy()
    expect(mockSetParams).not.toHaveBeenCalled()
    await settle()
    expect(mockSetParams).not.toHaveBeenCalled()
    await act(async () =>
      answer({ ...server(), clothes: { have: ['wool:cream', 'hat:crown'], free: false } }),
    )
    await settle()
    await rerender(<Tab />)
    expect(mockSetParams).toHaveBeenCalledTimes(1)
    expect(mockParams.open).toBeUndefined()
    expect(ui()).toMatchObject({ way: 'farm', sheet: null })
    expect(screen.getByTestId('closet-way')).toBeTruthy()
    expect(bar().props.pointerEvents).toBe('none')
    await arrive()
    expect(screen.queryByTestId('closet-way')).toBeNull()
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' } })
    expect(mockNavigate).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('tab', { name: 'Hats' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Crown' }))
    expect(getMyLook().hat).toBe('none')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    expect(getMyLook().hat).toBe('crown')
    expect(ui()).toMatchObject({ room: 'house', sheet: null })
    await act(async () => close('room'))
    expect(bar().props.pointerEvents).toBe('auto')

    // back later: nothing opens again
    mockFocused = false
    await rerender(<Tab />)
    mockFocused = true
    await rerender(<Tab />)
    await settle()
    expect(ui()).toMatchObject({ room: null, sheet: null })
  })

  it('opens by itself over Today when the farm fails to load', async () => {
    mockOpen.mockRejectedValue(new Error('offline'))
    const { rerender } = await render(<Tab />)
    await settle()
    await settle() // the failure is on the screen before the closet opens
    expect(mockNavigate.mock.calls).toEqual(byItself)
    mockFocused = false
    await rerender(<Tab />)
    expect(mockParams.open).toBeUndefined()
  })

  it('asks the server again on the next visit before it gives up', async () => {
    mockParams = {}
    mockOpen.mockRejectedValueOnce(new Error('offline'))
    const { rerender } = await render(<Tab />)
    await settle()
    expect(screen.getByText('Try again')).toBeTruthy()
    mockFocused = false
    await rerender(<Tab />)
    mockFocused = true
    mockParams = { open: 'closet' }
    await rerender(<Tab />)
    await settle()
    await arrive()
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' } })
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('opens at home from the device copy without a connection', async () => {
    const { state, ...clock } = server()
    mockStored.u1 = JSON.stringify({
      rev: 3,
      state,
      ev: [],
      dirty: false,
      clock: { ...clock, at: Date.now() },
    })
    mockOpen.mockRejectedValue(new Error('offline'))
    await render(<Tab />)
    await arrive()
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' } })
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it.each([
    ['a new player’s story', { intro: 0, barn: 0, g: 0 }, { k: 'intro' }],
    ['a ruin', { barn: 0, g: 2 }, null],
  ])('opens by itself with %s, which then starts from its beginning', async (_, more, scene) => {
    mockOpen.mockResolvedValue(server(more))
    const { rerender } = await render(<Tab />)
    await settle()
    expect(mockNavigate.mock.calls).toEqual(byItself)
    expect(ui()).toMatchObject({ scene, room: null, sheet: null, ride: null })
    expect(screen.queryByTestId('pasture-world')).toBeNull() // not played behind the closet
    mockFocused = false
    await rerender(<Tab />)
    expect(bar().props.pointerEvents).toBe('auto')
    expect(screen.queryByTestId('pasture-world')).toBeNull()
    mockFocused = true
    await rerender(<Tab />)
    await settle()
    expect(screen.getByTestId('pasture-world', { includeHiddenElements: true })).toBeTruthy()
    expect(ui()).toMatchObject({ scene, sheet: null })
    expect(mockNavigate).toHaveBeenCalledTimes(2)
  })

  it('opens by itself for a ruin that has been on the screen before', async () => {
    mockParams = {}
    mockOpen.mockResolvedValue(server({ barn: 0, g: 2 }))
    const { rerender } = await render(<Tab />)
    await settle()
    expect(screen.getByTestId('pasture-world')).toBeTruthy()
    mockFocused = false
    await rerender(<Tab />)
    mockFocused = true
    mockParams = { open: 'closet' }
    await rerender(<Tab />)
    await rerender(<Tab />)
    await settle()
    expect(mockNavigate.mock.calls).toEqual(byItself)
    mockFocused = false
    await rerender(<Tab />)
    expect(mockParams.open).toBeUndefined()
  })

  it('rides home from town, over a short ride', async () => {
    mockOpen.mockResolvedValue(server({ place: 'town' }))
    await render(<Tab />)
    await settle()
    expect(ui()).toMatchObject({ way: 'ride', ride: { to: 'farm' } })
    await act(async () => void (await new Promise((ok) => setTimeout(ok, 1300))))
    expect(ui()).toMatchObject({ place: 'farm', way: 'farm' })
    await arrive()
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' } })
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('comes after a chapter that waits', async () => {
    mockOpen.mockResolvedValue(server({ pend: 3 }))
    const { rerender } = await render(<Tab />)
    await settle()
    await rerender(<Tab />)
    expect(ui()).toMatchObject({ scene: { k: 'chapter', n: 3 }, way: null })
    expect(mockParams.open).toBeUndefined()
    await act(async () => {
      farm().st.pend = 0
      endScene()
    })
    await arrive()
    expect(ui()).toMatchObject({ room: 'house', sheet: { k: 'closet' } })
  })

  it.each(['the tab is left', 'the app is left', 'Android goes back'])(
    'lets go on the way when %s',
    async (how) => {
      const os = jest.replaceProperty(Platform, 'OS', 'android')
      const back = jest
        .spyOn(BackHandler, 'addEventListener')
        .mockImplementation(() => ({ remove: () => undefined }))
      const app = jest.spyOn(AppState, 'addEventListener')
      app.mockClear()
      const { rerender } = await render(<Tab />)
      await settle()
      await rerender(<Tab />)
      expect(ui()).toMatchObject({ way: 'farm', locked: true })
      if (how === 'the tab is left') {
        mockFocused = false
        await rerender(<Tab />)
      } else
        await act(async () => {
          if (how === 'Android goes back')
            expect((back.mock.calls.at(-1)![1] as () => unknown)()).toBe(true)
          else app.mock.calls.forEach(([, heard]) => heard('background'))
        })
      expect(ui()).toMatchObject({ way: null, locked: false })
      await arrive()
      expect(ui()).toMatchObject({ way: null, room: null, sheet: null })
      expect(screen.queryByTestId('closet-way')).toBeNull()
      expect(bar().props.pointerEvents).toBe('auto')
      back.mockRestore()
      os.restore()
    },
  )

  it('is forgotten when the player leaves before the farm is there', async () => {
    let answer: (v: unknown) => void = () => undefined
    mockOpen.mockReturnValue(new Promise((ok) => (answer = ok)))
    const { rerender } = await render(<Tab />)
    await settle()
    mockFocused = false
    await rerender(<Tab />)
    expect(mockParams.open).toBeUndefined()
    await act(async () => answer(server()))
    mockFocused = true
    await rerender(<Tab />)
    await settle()
    expect(ui()).toMatchObject({ room: null, sheet: null })
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('gives the bar back when something takes the player away from an open closet', async () => {
    const { rerender } = await render(<Tab />)
    await settle()
    await rerender(<Tab />)
    expect(bar().props.pointerEvents).toBe('none')
    mockFocused = false
    await rerender(<Tab />)
    expect(bar().props.pointerEvents).toBe('auto')
  })
})

describe('scenes for checking', () => {
  it('?scene=farm-day opens without the server', async () => {
    mockParams = { scene: 'farm-day' }
    await render(<Tab />)
    await settle()
    expect(screen.getByTestId('pasture-world')).toBeTruthy()
    expect(farm().st.coins).toBe(640)
    expect(mockOpen).not.toHaveBeenCalled()
  })
})
