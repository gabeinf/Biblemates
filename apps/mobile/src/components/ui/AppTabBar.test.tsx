import type { ComponentProps } from 'react'
import { Dimensions, StyleSheet } from 'react-native'
import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { setTabBarHidden } from '../../lib/tab-bar'
import { PASTURE_NIGHT, TAB, TAB_SKINS, tabScale } from '../../theme/tab-bar'
import { setUi, ui } from '../pasture/store'
import { AppTabBar } from './AppTabBar'

let mockLeft = 0
// the colors live in animated styles
jest.mock('react-native-reanimated', () => {
  const { reanimatedStub } = jest.requireActual<{ reanimatedStub: () => object }>(
    '../../../jest.reanimated',
  )
  return { ...reanimatedStub(), useAnimatedStyle: (style: () => object) => style() }
})
jest.mock('../../hooks/use-quest-state', () => ({ useQuestBadge: () => mockLeft }))

const NAMES = ['pasture', 'quests', 'today', 'circle', 'study']
const LABELS = ['Pasture', 'Quests', 'Today', 'Circle', 'Study']
function setup(index = 2, names: string[] = NAMES) {
  const navigate = jest.fn()
  const props = {
    state: { index, routes: names.map((name) => ({ key: `${name}-k`, name })) },
    emitter: { emit: () => ({ defaultPrevented: false }) },
    navigateToTab: navigate,
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
  }
  return { navigate, ui: <AppTabBar {...(props as unknown as ComponentProps<typeof AppTabBar>)} /> }
}
const barStyle = () => StyleSheet.flatten(screen.getByTestId('tab-bar').props.style)

describe('AppTabBar', () => {
  afterEach(async () => {
    await act(async () => {
      setTabBarHidden(false)
      setUi({ phase: 'day' })
    })
    mockLeft = 0
    jest.restoreAllMocks()
  })

  it('renders the five labelled tabs in order, with the current one selected', async () => {
    await render(setup(2).ui)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(LABELS)
    expect(tabs.map((t) => t.props.accessibilityState.selected)).toEqual([
      false,
      false,
      true,
      false,
      false,
    ])
  })

  it('navigates on press, and does nothing for the selected tab', async () => {
    const { navigate, ui } = setup(2)
    await render(ui)
    await fireEvent.press(screen.getByLabelText('Study'))
    expect(navigate).toHaveBeenCalledWith('study-k')
    await fireEvent.press(screen.getByLabelText('Today'))
    expect(navigate).toHaveBeenCalledTimes(1)
  })

  it('renders nothing while hidden', async () => {
    setTabBarHidden(true)
    await render(setup().ui)
    expect(screen.queryAllByRole('tab')).toHaveLength(0)
  })

  it.each([
    [0, '#A9B66EF2'],
    [1, '#BEDCBEF5'],
    [2, '#8FB873F2'],
    [3, '#EADCC0F2'],
    [4, '#BFD8EBF2'],
  ])('tab %i tints the bar %s', async (index, bg) => {
    jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 23, 12).getTime())
    await render(setup(index).ui)
    expect(barStyle()).toMatchObject({ backgroundColor: bg })
  })

  it('keeps Study lit and tinted on the hidden plan detail tab', async () => {
    await render(setup(5, [...NAMES, 'plan']).ui)
    expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityState.selected)).toEqual([
      false,
      false,
      false,
      false,
      true,
    ])
    expect(barStyle()).toMatchObject({ backgroundColor: '#BFD8EBF2' })
  })

  it('pressing Study on Plan detail goes back to Study', async () => {
    const { navigate, ui } = setup(5, [...NAMES, 'plan'])
    await render(ui)
    await fireEvent.press(screen.getByLabelText('Study'))
    expect(navigate).toHaveBeenCalledWith('study-k')
  })

  it.each([
    [12, 'day', '#A9B66EF2'],
    [20, 'eve', '#59674BF2'],
    [23, 'late', '#2E4740F2'],
  ])('knows the pasture’s tint at %i:00 before anyone goes there', async (hour, phase, bg) => {
    const now = new Date(2026, 11, 23, hour).getTime()
    jest.spyOn(Date, 'now').mockReturnValue(now)
    const { rerender } = await render(setup(2).ui)
    expect(ui().phase).toBe(phase)
    expect(barStyle()).toMatchObject({ backgroundColor: '#8FB873F2' })
    await rerender(setup(0).ui)
    expect(barStyle()).toMatchObject({ backgroundColor: bg })
  })

  it('shows one pill, as strong on every bar by day and night', async () => {
    await render(setup(3).ui)
    const pill = (name: string) =>
      StyleSheet.flatten(screen.getByTestId(`pill-${name}`).props.style)
    expect(NAMES.map((n) => pill(n).opacity)).toEqual([0, 0, 0, 1, 0])
    expect(pill('circle').backgroundColor).toBe(TAB_SKINS.circle.active)
    // CIE L*: equal steps look equal
    const lightness = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) =>
        v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
      )
      return 116 * Math.cbrt(0.2126 * r! + 0.7152 * g! + 0.0722 * b!) - 16
    }
    for (const { bg, active } of [
      ...Object.values(TAB_SKINS),
      PASTURE_NIGHT.eve!,
      PASTURE_NIGHT.late!,
    ]) {
      const bar = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16)),
        a = parseInt(active.slice(7), 16) / 255
      expect(active.slice(0, 7)).toBe('#ffffff')
      const lift = lightness(bar.map((v) => v + (255 - v) * a)) - lightness(bar)
      expect(Math.abs(lift - 6)).toBeLessThan(0.3)
    }
  })

  it('shows the Quests badge only while Quests is not active, with the count in its label', async () => {
    mockLeft = 3
    const { rerender } = await render(setup(2).ui)
    expect(screen.getByTestId('quests-badge')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Quests, 3 daily quests left' })).toBeTruthy()
    await rerender(setup(1).ui)
    expect(screen.queryByTestId('quests-badge')).toBeNull()
    expect(screen.getByRole('tab', { name: 'Quests' })).toBeTruthy()
  })

  it('hides the badge at 0, says "quest" at 1 and caps the label at 9+', async () => {
    const { rerender } = await render(setup(2).ui)
    expect(screen.queryByTestId('quests-badge')).toBeNull()
    mockLeft = 1
    await rerender(setup(2).ui)
    expect(screen.getByText('1')).toBeTruthy()
    expect(screen.getByLabelText('Quests, 1 daily quest left')).toBeTruthy()
    mockLeft = 12
    await rerender(setup(2).ui)
    expect(screen.getByText('9+')).toBeTruthy()
  })

  it.each([
    [320, 320 / 299],
    [393, 393 / 299],
    [430, 430 / 299],
    [768, 1.5],
    [200, 1],
  ])('at %ipt every size is the lab size x %f (clamped to 1..1.5)', async (width, k) => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height: 900, scale: 3, fontScale: 1 })
    mockLeft = 2
    await render(setup(2).ui)
    expect(tabScale(width)).toBeCloseTo(k)
    expect(barStyle()).toMatchObject({
      height: TAB.content * k,
      paddingTop: TAB.padTop * k,
      paddingHorizontal: TAB.padSide * k,
    })
    const item = StyleSheet.flatten(screen.getByLabelText('Today').props.style)
    expect(item).toMatchObject({
      height: TAB.button * k,
      borderRadius: TAB.radius * k,
      gap: TAB.gap * k,
    })
    expect(item.height).toBeGreaterThanOrEqual(44)
    const label = StyleSheet.flatten(screen.getByText('Today').props.style)
    expect(label).toMatchObject({ fontSize: TAB.label * k, fontFamily: 'Rubik_500Medium' })
    const badge = StyleSheet.flatten(screen.getByTestId('quests-badge').props.style)
    expect(badge).toMatchObject({
      width: TAB.badge * k,
      height: TAB.badge * k,
      borderRadius: TAB.badgeRadius * k,
      top: TAB.badgeTop * k,
      right: TAB.badgeRight * k,
    })
  })
})
