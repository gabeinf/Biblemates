import type { ComponentProps } from 'react'
import { StyleSheet } from 'react-native'
import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { setTabBarHidden, setTabBarTint } from '../../lib/tab-bar'
import { AppTabBar } from './AppTabBar'

let mockClaimable = 0
jest.mock('../../hooks/use-quest-state', () => ({ useQuestBadge: () => mockClaimable }))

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
      setTabBarTint(null)
    })
    mockClaimable = 0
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
    await render(setup(index).ui)
    expect(barStyle()).toMatchObject({ backgroundColor: bg, borderTopColor: 'transparent' })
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

  it('a screen override beats the default tint', async () => {
    setTabBarTint({ bg: '#123456', label: '#000', active: '#fff' })
    await render(setup(0).ui)
    expect(barStyle()).toMatchObject({ backgroundColor: '#123456' })
  })

  it('shows the Quests badge only while Quests is not active', async () => {
    mockClaimable = 2
    const { rerender } = await render(setup(2).ui)
    expect(screen.getByTestId('quests-badge')).toBeTruthy()
    await rerender(setup(1).ui)
    expect(screen.queryByTestId('quests-badge')).toBeNull()
  })

  it('has no badge when nothing is claimable', async () => {
    await render(setup(2).ui)
    expect(screen.queryByTestId('quests-badge')).toBeNull()
  })
})
