// Screen test for the Pasture tab. Lives outside app/ so expo-router doesn't treat it as a route.
import type { ComponentProps } from 'react'
import { AppState, StyleSheet } from 'react-native'
import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fresh } from '@biblemates/pasture'
import { loadSkia } from '../../jest.skia'
import Pasture from '../app/(main)/(tabs)/pasture'
import {
  close,
  farm,
  setUi,
  ui,
  type SceneState,
  type SheetState,
} from '../components/pasture/store'
import { AppTabBar } from '../components/ui/AppTabBar'

const NOON = Date.parse('2026-12-23T12:00:00Z')
let mockParams: { scene?: string } = {}
let mockFocused = true
const mockOpen = jest.fn<() => Promise<unknown>>()
const mockCommit = jest.fn<(rev: number, state: object, ev: object[]) => Promise<unknown>>()
const mockStored: Record<string, string> = {}

jest.mock('expo-router', () => ({
  useIsFocused: () => mockFocused,
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ getParent: () => undefined }),
}))
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }))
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
const settle = () => act(async () => void (await new Promise((ok) => setTimeout(ok, 30))))

beforeAll(loadSkia)
beforeEach(() => {
  mockParams = {}
  mockFocused = true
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

  it('plays a dawn that has passed as soon as the player is back, even offline', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener')
    await render(<Tab />)
    await settle()
    expect(ui().scene).toBeNull()
    mockOpen.mockRejectedValue(new Error('offline'))
    const tomorrow = Date.now() + 86_400_000
    const now = jest.spyOn(Date, 'now').mockImplementation(() => tomorrow)
    const back = listen.mock.calls.filter(([type]) => type === 'change').at(-1)![1]
    await act(async () => back('active'))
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

  it('gives the bar back when the tab is left', async () => {
    const { rerender } = await render(<Tab />)
    await settle()
    await act(async () => setUi({ sheet: { k: 'box' } }))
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

  it('every slot renders its stub', async () => {
    mockParams = { scene: 'farm-day' }
    await render(<Tab />)
    await settle()
    const sheets: [SheetState, string][] = [
      [{ k: 'box' }, 'The market box'],
      [{ k: 'bag' }, 'Your bag'],
      [{ k: 'eat' }, 'Energy'],
      [{ k: 'rebuild', what: 'well' }, 'Rebuild'],
      [{ k: 'shop', shop: 'barn' }, 'Shop'],
    ]
    for (const [sheet, name] of sheets) {
      await act(async () => setUi({ sheet }))
      expect(screen.getByTestId(`slot-${name}`)).toBeTruthy()
      await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
      expect(ui().sheet).toBeNull()
    }
    const covers: [Parameters<typeof setUi>[0], string][] = [
      [{ room: 'house' }, 'Your house'],
      [{ room: 'coop' }, 'The coop'],
      [{ build: { mode: 'place', k: 'fence', cat: 0 } }, 'place'],
      ...(
        [
          [{ k: 'intro' }, 'intro'],
          [{ k: 'chapter', n: 2 }, 'chapter'],
          [{ k: 'morning' }, 'Good morning'],
          [{ k: 'talk', who: 'Clover', line: '', verse: '', ref: '' }, 'Clover'],
        ] as [SceneState, string][]
      ).map(([scene, name]) => [{ scene }, name] as [Parameters<typeof setUi>[0], string]),
    ]
    for (const [open, name] of covers) {
      await act(async () => setUi(open))
      expect(screen.getByTestId(`slot-${name}`)).toBeTruthy()
      await fireEvent.press(screen.getByRole('button', { name: 'Go on' }))
      expect(screen.queryByTestId(`slot-${name}`)).toBeNull()
    }
    await act(async () => setUi({ ride: { to: 'town' } }))
    expect(screen.getByTestId('slot-Off to town')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Go on' }))
    expect(ui()).toMatchObject({ ride: null, place: 'town' })
    const before = farm().st.day
    await act(async () => setUi({ scene: { k: 'night' } }))
    await fireEvent.press(screen.getByRole('button', { name: 'Go on' }))
    expect(farm().st.day).toBe(before + 1)
  })
})
