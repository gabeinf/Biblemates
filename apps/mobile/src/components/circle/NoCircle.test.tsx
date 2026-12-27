import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { CIRCLE_FULL } from '../../lib/invite-code'
import { clearWelcome, setWelcome } from '../../lib/welcome-store'

const mockNavigate = jest.fn()
const mockSetParams = jest.fn()
let mockParams: { start?: string } = {}
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setParams: mockSetParams }),
}))
let mockMode: (m: string) => void
jest.mock('../CircleChooser', () => ({
  CircleChooser: ({ mode, onModeChange }: { mode: string; onModeChange: (m: string) => void }) => {
    mockMode = onModeChange
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return (<Text>{`mode ${mode}`}</Text>) as ReactNode
  },
}))
jest.mock('../ui', () => ({
  LambView: () => null,
  Muted: jest.requireActual<typeof import('react-native')>('react-native').Text,
}))

let mockStreak: number | null | undefined
jest.mock('../../hooks/use-study-stats', () => ({ useStudyStats: () => ({ streak: mockStreak }) }))

import { NoCircle } from './NoCircle'

afterEach(clearWelcome)

describe('the Circle tab without a circle', () => {
  it('invites to one', async () => {
    await render(<NoCircle />)
    expect(screen.getByText(/Start a circle, or join one/)).toBeTruthy()
  })
  it('says why there is none when theirs filled up during the sign-up', async () => {
    setWelcome('Ruth', CIRCLE_FULL)
    await render(<NoCircle />)
    expect(screen.getByText(CIRCLE_FULL)).toBeTruthy()
  })
  it('has the menu too', async () => {
    await render(<NoCircle />)
    await fireEvent.press(screen.getByRole('button', { name: 'Menu' }))
    expect(mockNavigate).toHaveBeenCalledWith('/profile')
  })
  it.each([
    [12, '12 day streak'],
    [null, 'Streak'], // asking failed: the page has its own "Try again"
  ])('a double tap on the streak opens it once (%s)', async (n, name) => {
    mockStreak = n
    await render(<NoCircle />)
    mockNavigate.mockClear()
    await fireEvent.press(screen.getByRole('button', { name }))
    await fireEvent.press(screen.getByRole('button', { name }))
    expect(mockNavigate.mock.calls).toEqual([['/streak']])
    mockStreak = undefined
  })
  it('has no streak button before the streak is known', async () => {
    await render(<NoCircle />)
    expect(screen.queryByRole('button', { name: 'Streak' })).toBeNull()
  })
  it('opens the form a link asks for, once: Back and a later visit are free of it', async () => {
    mockParams = { start: 'join' }
    const view = await render(<NoCircle />)
    expect(screen.getByText('mode join')).toBeTruthy()
    expect(mockSetParams).toHaveBeenCalledWith({ start: undefined })
    await act(async () => mockMode('choose'))
    expect(screen.getByText('mode choose')).toBeTruthy()
    mockParams = {}
    await view.rerender(<NoCircle />)
    expect(screen.getByText('mode choose')).toBeTruthy()
    mockParams = { start: 'join' } // asked again
    await view.rerender(<NoCircle />)
    expect(screen.getByText('mode join')).toBeTruthy()
    mockParams = {}
  })
})
