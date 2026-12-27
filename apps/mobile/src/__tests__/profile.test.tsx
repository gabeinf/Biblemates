import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert, Linking } from 'react-native'
import Profile from '../app/(main)/profile'
import { registerForPush } from '../services/notifications'

let mockStreak = 0
let mockPerm = 'granted'
const mockMutate = jest.fn()
const mockRefetch = jest.fn()
const mockSignOut = jest.fn<() => Promise<{ error: Error | null }>>()
let mockPrefsError = false
const mockPrefs = {
  daily_reminder: false,
  reminder_hour: 20,
  circle_activity: true,
  encouragements: true,
  quiet_start: null,
  quiet_end: null,
}
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('expo-clipboard', () => ({}))
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }))
jest.mock('@expo/vector-icons/Ionicons', () => () => null)
jest.mock('../lib/purchases', () => ({
  privacyUrl: () => null,
  restore: jest.fn(),
  termsUrl: () => '',
}))
const mockGetTranslation = jest.fn(() => 'web')
const mockSetTranslation = jest.fn()
jest.mock('../lib/reader-prefs', () => ({
  getLastTranslation: () => mockGetTranslation(),
  setLastTranslation: (t: string) => mockSetTranslation(t),
}))
jest.mock('../lib/supabase', () => ({ supabase: { auth: { signOut: () => mockSignOut() } } }))
jest.mock('../services/notifications', () => ({
  unregisterPush: jest.fn(),
  getPushPermission: async () => mockPerm,
  registerForPush: jest.fn(async () => null),
}))
jest.mock('../services/profile', () => ({ deleteAccount: jest.fn() }))
jest.mock('../hooks/use-auth-context', () => ({
  useAuthContext: () => ({ profile: { display_name: 'Gabe', avatar_url: null } }),
  useUserId: () => 'me',
}))
jest.mock('../hooks/queries', () => ({
  useMyCircle: () => ({ data: { id: 'c1', name: 'Grace Group', invite_code: 'ABC' } }),
  useLeaveCircle: () => ({ mutate: jest.fn() }),
  useMembers: () => ({ isPending: false, data: [] }),
  usePrefs: () => ({
    data: mockPerm === 'granted' || mockPrefsError ? undefined : mockPrefs,
    isError: mockPrefsError,
    refetch: mockRefetch,
  }),
  useStreak: () => mockStreak,
  useSharedStreak: () => ({ data: null }), // a server without the shared streak
  useStreakHistory: () => ({ data: { completedAt: [] } }),
  useUpdatePrefs: () => ({ mutate: mockMutate }),
}))
jest.mock('../components/ui/Chibi', () => ({
  Chibi: ({ sheep }: { sheep?: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native')
    return <Text>{`sheep:${sheep}`}</Text>
  },
}))

describe('Profile header sheep', () => {
  it('is proud while a streak is running', async () => {
    mockStreak = 3
    await render(<Profile />)
    expect(screen.getByText('sheep:proud')).toBeTruthy()
  })

  it('rests with no streak', async () => {
    mockStreak = 0
    await render(<Profile />)
    expect(screen.getByText('sheep:idle')).toBeTruthy()
  })
})

describe('Profile notification permission', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows a Settings banner when the OS denied notifications', async () => {
    mockPerm = 'denied'
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    await render(<Profile />)
    fireEvent.press(await screen.findByText('Turn on in Settings'))
    expect(open).toHaveBeenCalled()
  })

  it('asks the OS when a reminder is switched on while undetermined', async () => {
    mockPerm = 'undetermined'
    await render(<Profile />)
    await screen.findByText('Daily reading reminder')
    expect(screen.queryByText('Turn on in Settings')).toBeNull()
    fireEvent(screen.getAllByRole('switch')[0], 'valueChange', true)
    await waitFor(() => expect(registerForPush).toHaveBeenCalledWith('me', true))
  })
})

describe('Profile time pickers', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockPerm = 'undetermined'
    Object.assign(mockPrefs, {
      daily_reminder: true,
      reminder_hour: 20,
      quiet_start: 22,
      quiet_end: 7,
    })
  })

  const adjust = async (label: string, actionName: string) =>
    await fireEvent(screen.getByLabelText(label), 'accessibilityAction', {
      nativeEvent: { actionName },
    })

  it('shows reminder time and quiet hours with AM/PM', async () => {
    await render(<Profile />)
    expect(await screen.findByText('8:00 PM')).toBeTruthy()
    expect(screen.getByText('10:00 PM')).toBeTruthy()
    expect(screen.getByText('7:00 AM')).toBeTruthy()
  })

  it('changes the reminder hour from the wheel', async () => {
    await render(<Profile />)
    await fireEvent.press(await screen.findByLabelText('Reminder time, 8:00 PM'))
    await adjust('Reminder time', 'increment')
    expect(mockMutate).toHaveBeenCalledWith({ reminder_hour: 21 }, expect.anything())
  })

  it('changes quiet hours start and end', async () => {
    await render(<Profile />)
    await fireEvent.press(await screen.findByLabelText('Quiet hours from, 10:00 PM'))
    await adjust('Quiet hours from', 'decrement')
    expect(mockMutate).toHaveBeenCalledWith({ quiet_start: 21 }, expect.anything())
    await fireEvent.press(screen.getByLabelText('Quiet hours until, 7:00 AM'))
    await adjust('Quiet hours until', 'increment')
    expect(mockMutate).toHaveBeenCalledWith({ quiet_end: 8 }, expect.anything())
  })
})

describe('Profile failures', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockMutate.mockReset()
    mockPerm = 'undetermined'
    mockPrefsError = false
    Object.assign(mockPrefs, {
      daily_reminder: true,
      reminder_hour: 20,
      quiet_start: null,
      quiet_end: null,
    })
  })

  it('shows a retry instead of a skeleton when the prefs fail to load', async () => {
    mockPrefsError = true
    await render(<Profile />)
    await fireEvent.press(await screen.findByText('Try again'))
    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('tells the user when a toggle could not be saved', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    mockMutate.mockImplementation(((_patch: unknown, opts: { onError?: () => void }) =>
      opts.onError?.()) as never)
    await render(<Profile />)
    await screen.findByText('Daily reading reminder')
    fireEvent(screen.getAllByRole('switch')[1], 'valueChange', false)
    expect(mockMutate).toHaveBeenCalledWith({ circle_activity: false }, expect.anything())
    expect(alert).toHaveBeenCalledWith('Could not save', expect.any(String))
  })

  it('shows the error when sign out fails', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    mockSignOut.mockResolvedValue({ error: new Error('offline') })
    await render(<Profile />)
    fireEvent.press(await screen.findByText('Sign out'))
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Error signing out', 'offline'))
  })
})

describe('Profile reading section', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetTranslation.mockReturnValue('web')
  })

  it('lists the current translation and saves a new one for the Bible screen', async () => {
    await render(<Profile />)
    expect(screen.getByLabelText('World English Bible').props.accessibilityState).toMatchObject({
      selected: true,
    })
    expect(screen.getByLabelText('King James Version').props.accessibilityState).toMatchObject({
      selected: false,
    })
    await fireEvent.press(screen.getByLabelText('King James Version'))
    expect(mockSetTranslation).toHaveBeenCalledWith('kjv')
    expect(screen.getByLabelText('King James Version').props.accessibilityState).toMatchObject({
      selected: true,
    })
  })

  it('starts on the saved translation', async () => {
    mockGetTranslation.mockReturnValue('ylt')
    await render(<Profile />)
    expect(
      screen.getByLabelText("Young's Literal Translation").props.accessibilityState,
    ).toMatchObject({ selected: true })
  })
})
