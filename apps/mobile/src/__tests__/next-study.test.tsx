// The end of a circle's study: what each member sees on the Circle tab, the owner's pick, and "Change study" in Settings.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'
import { NextStudy } from '../components/circle/NextStudy'
import { CircleSettings } from '../components/settings/CircleSettings'
import { todayIso } from '../lib/study-day'

const mockStudies = ['Abide', 'Fear', 'Rest'].map((title) => ({
  id: title,
  slug: title.toLowerCase(),
  title,
  description: 'Seven days.',
  total_days: 7,
}))
const day = (n: number) => {
  const d = new Date()
  return todayIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}
const study = (title: string, startsIn: number, next?: object) => ({
  id: `cs-${title}`,
  circle_id: 'c1',
  study_id: title,
  started_on: day(startsIn),
  status: 'active',
  study: { ...mockStudies.find((s) => s.title === title)!, days: [] },
  ...(next && { next }),
})
let mockCs: object | null
let mockMe = 'u1'
const mockConfig = jest.fn<() => Promise<object>>()
const mockStart = jest.fn<(id: string) => Promise<void>>()
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: () => undefined }) }))
jest.mock('expo-clipboard', () => ({}))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
jest.mock('../services/notifications', () => ({}))
jest.mock('../services/app-config', () => ({ getAppConfig: () => mockConfig() }))
jest.mock('../services/study', () => ({
  getActiveCircleStudy: async () => mockCs,
  listStudies: async () => mockStudies,
  startStudy: (id: string) => mockStart(id),
}))
jest.mock('../services/circles', () => ({
  getMyCircle: async () => ({ id: 'c1', name: 'Flock', invite_code: 'ABC', open: true }),
  getMembers: async () => [
    { user_id: 'u2', role: 'member', profile: { display_name: 'Boaz' } },
    { user_id: 'u1', role: 'owner', profile: { display_name: 'Ruth Miller' } },
  ],
}))
jest.mock('../hooks/use-auth-context', () => ({
  useAuthContext: () => ({ userId: mockMe }),
  useUserId: () => mockMe,
}))
jest.mock('../hooks/use-my-look', () => ({
  useMyLook: () =>
    jest.requireActual<typeof import('../lib/sheepLook')>('../lib/sheepLook').DEFAULT_LOOK,
  useLooks: () => ({}),
}))

const show = (what: 'tab' | 'settings') =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}
    >
      {what === 'tab' ? <NextStudy circleId="c1" /> : <CircleSettings />}
    </QueryClientProvider>,
  )
const row = (name: RegExp) => screen.getByRole('button', { name })
const alert = jest.spyOn(Alert, 'alert')

beforeEach(() => {
  jest.clearAllMocks()
  alert.mockImplementation(() => {})
  mockMe = 'u1'
  mockConfig.mockImplementation(async () => ({}))
  mockCs = study('Fear', -6)
  mockStart.mockImplementation(async (id) => {
    mockCs = study('Fear', -6, study(id, 1))
  })
})

describe('the Circle tab', () => {
  it('says nothing before the last day', async () => {
    mockCs = study('Fear', -5)
    await show('tab')
    await act(async () => {})
    expect(screen.queryByTestId('next-study')).toBeNull()
  })

  it('lets the owner pick the next one from a sheet, once, and then says when it begins', async () => {
    await show('tab')
    expect(await screen.findByText('You finished Fear together.')).toBeTruthy()
    await fireEvent.press(await screen.findByText('Pick the next study'))
    await screen.findByText('Rest · 7 days')
    await act(async () => {
      fireEvent.press(row(/^Rest/))
      fireEvent.press(row(/^Rest/))
    })
    expect(await screen.findByText('Rest starts tomorrow.')).toBeTruthy()
    expect(mockStart.mock.calls).toEqual([['Rest']])
    expect(screen.queryByText('Pick the next study')).toBeNull()
    await waitFor(() => expect(screen.queryByTestId('next-study-sheet')).toBeNull())
    expect(alert).not.toHaveBeenCalled()
  })

  it('a pick that did not go through says so, and the sheet is still there to try again', async () => {
    mockStart.mockRejectedValueOnce(new Error('Network request failed'))
    await show('tab')
    await fireEvent.press(await screen.findByText('Pick the next study'))
    await screen.findByText('Rest · 7 days')
    await fireEvent.press(row(/^Rest/))
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        'Could not save',
        'No connection. Check it and try again.',
      ),
    )
    await fireEvent.press(row(/^Rest/))
    expect(await screen.findByText('Rest starts tomorrow.')).toBeTruthy()
  })

  it('shows nothing on a server without the migration', async () => {
    mockConfig.mockRejectedValue(new Error('Could not find the table'))
    await show('tab')
    await act(async () => {})
    expect(screen.queryByTestId('next-study')).toBeNull()
  })

  it('tells the others who is choosing', async () => {
    mockMe = 'u2'
    await show('tab')
    expect(await screen.findByText('Ruth is choosing the next one.')).toBeTruthy()
    expect(screen.queryByText('Pick the next study')).toBeNull()
  })
})

describe('Settings', () => {
  it('the owner changes it after a question, but not to the one that is on', async () => {
    mockCs = study('Fear', -2)
    await show('settings')
    await fireEvent.press(await screen.findByRole('button', { name: 'Change study, Fear' }))
    await screen.findByText('Rest · 7 days')
    expect(row(/^Fear, 7 days/).props.accessibilityState).toMatchObject({ disabled: true })
    await act(async () => {
      fireEvent.press(row(/^Rest/))
      fireEvent.press(row(/^Rest/))
    })
    expect(alert).toHaveBeenCalledTimes(1)
    expect(mockStart).not.toHaveBeenCalled()
    const [title, text, buttons] = alert.mock.lastCall!
    expect(title).toBe('Change to Rest?')
    expect(text).toBe(
      'Today’s reading stays, then it starts at day 1. Everyone keeps their finished days, and the streak goes on.',
    )
    await act(async () => (buttons as AlertButton[])[1].onPress!())
    expect(mockStart).toHaveBeenCalledWith('Rest')
    expect(await screen.findByText('Rest starts tomorrow.')).toBeTruthy()
  })

  it('is not a member’s to change', async () => {
    mockMe = 'u2'
    await show('settings')
    await screen.findByTestId('head-count')
    expect(screen.queryByText('Change study')).toBeNull()
  })
})
