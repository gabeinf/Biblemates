import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert, Linking } from 'react-native'
import Settings from '../app/(main)/profile'
import type { PushState } from '../services/notifications'

let mockPush: PushState = 'on'
const mockPushState = jest.fn(async (_user: string, _ask: boolean) => mockPush)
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
jest.mock('expo-constants', () => ({
  expoConfig: { version: '1.0.0' },
  platform: { ios: { buildNumber: '42' } },
}))
jest.mock('expo-device', () => ({ modelName: 'iPhone 15', osName: 'iOS', osVersion: '19.1' }))
const mockCopy = jest.fn<(s: string) => Promise<boolean>>(async () => true)
jest.mock('expo-clipboard', () => ({ setStringAsync: (s: string) => mockCopy(s) }))
const mockManage = jest.fn(async () => {})
jest.mock('../lib/pro', () => ({ refreshPro: async () => {} }))
jest.mock('../lib/purchases', () => ({
  manageSubscription: () => mockManage(),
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
const mockWriteLocal = jest.fn<(k: string, v: string) => boolean>(() => true)
jest.mock('../lib/pasture-storage', () => ({
  readLocal: () => null,
  writeLocal: (k: string, v: string) => mockWriteLocal(k, v),
}))
jest.mock('../lib/supabase', () => ({ supabase: { auth: { signOut: () => mockSignOut() } } }))
jest.mock('../services/notifications', () => ({
  unregisterPush: jest.fn(),
  getPushState: (user: string, ask: boolean) => mockPushState(user, ask),
}))
const mockUpdateProfile = jest.fn<(id: string, patch: unknown) => Promise<void>>(async () => {})
const mockRefreshProfile = jest.fn(async () => {})
const mockRefreshCircle = jest.fn()
jest.mock('../services/profile', () => ({
  deleteAccount: jest.fn(),
  updateProfile: (id: string, p: unknown) => mockUpdateProfile(id, p),
}))
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }))
jest.mock('../hooks/use-auth-context', () => ({
  useAuthContext: () => ({
    userId: 'me',
    profile: { display_name: 'Gabe', avatar_url: null },
    claims: { email: 'gabe@example.com' },
    refreshProfile: () => mockRefreshProfile(),
  }),
  useUserId: () => 'me',
}))
let mockHelpEmail: string | null = null
jest.mock('../hooks/queries', () => ({
  useAppConfig: () => ({ help_email: mockHelpEmail }),
  refreshCircle: () => mockRefreshCircle(),
  usePrefs: () => ({
    data: mockPrefsError ? undefined : mockPrefs,
    isError: mockPrefsError,
    refetch: mockRefetch,
  }),
  useUpdatePrefs: () => ({ mutate: mockMutate }),
}))
jest.mock('../components/settings/CircleSettings', () => ({ CircleSettings: () => null }))

describe('Settings: Scripture chat uses AI', () => {
  it('is off until allowed, says where the words go, and can be taken back', async () => {
    await render(<Settings />)
    const row = () => screen.getByLabelText('Scripture chat uses AI')
    expect(row().props.value).toBe(false)
    expect(screen.getByText(/sent to Anthropic and OpenAI/)).toBeTruthy()
    await fireEvent(row(), 'valueChange', true)
    expect(row().props.value).toBe(true)
    expect(mockWriteLocal).toHaveBeenLastCalledWith('chat-ai:v1:me', 'yes')
    await fireEvent(row(), 'valueChange', false)
    expect(row().props.value).toBe(false)
    expect(mockWriteLocal).toHaveBeenLastCalledWith('chat-ai:v1:me', 'no')
  })
})

describe('Settings', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('has my name and email, and nothing that has its own place elsewhere', async () => {
    await render(<Settings />)
    expect(screen.getByLabelText('Name, Gabe')).toBeTruthy()
    expect(screen.getByText('gabe@example.com')).toBeTruthy()
    for (const gone of [/streak/i, /seeds/i, /days read/i, /sheep/i, /edit profile/i, /photo/i])
      expect(screen.queryByText(gone)).toBeNull()
    const buttons = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)
    expect(buttons.at(-1)).toBe('Delete account')
  })

  it('changes the name my circle sees', async () => {
    await render(<Settings />)
    await fireEvent.press(screen.getByLabelText('Name, Gabe'))
    const field = screen.getByLabelText('The name your circle sees')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await fireEvent.changeText(field, '  ')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await fireEvent.changeText(field, ' Gabriel ')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByTestId('name-sheet')).toBeNull())
    expect(mockUpdateProfile).toHaveBeenCalledWith('me', { display_name: 'Gabriel' })
    expect(mockRefreshProfile).toHaveBeenCalled()
    expect(mockRefreshCircle).toHaveBeenCalled()
  })

  it('a name that could not be saved is still there to try again', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    mockUpdateProfile.mockRejectedValueOnce(new Error('offline'))
    await render(<Settings />)
    await fireEvent.press(screen.getByLabelText('Name, Gabe'))
    await fireEvent.changeText(screen.getByLabelText('The name your circle sees'), 'Gabriel')
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not save', 'offline'))
    expect(screen.getByDisplayValue('Gabriel')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByTestId('name-sheet')).toBeNull())
  })

  it.each([
    ['back', () => fireEvent(screen.getByTestId('name-modal'), 'requestClose')],
    ['a tap outside', () => fireEvent.press(screen.getByLabelText('Close'))],
  ])('the name sheet closes by %s and saves nothing', async (_n, leave) => {
    await render(<Settings />)
    await fireEvent.press(screen.getByLabelText('Name, Gabe'))
    await leave()
    expect(screen.queryByTestId('name-sheet')).toBeNull()
    expect(mockUpdateProfile).not.toHaveBeenCalled()
  })
})

describe('Settings: notification permission', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('says On, with nothing to press', async () => {
    mockPush = 'on'
    await render(<Settings />)
    expect(await screen.findByText('On')).toBeTruthy()
    for (const label of ['Open iPhone Settings', 'Turn on', 'Try again'])
      expect(screen.queryByText(label)).toBeNull()
    expect(mockPushState).toHaveBeenCalledWith('me', false) // looking never asks the OS
  })

  it('says Off in iPhone Settings, and opens them', async () => {
    mockPush = 'off'
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    await render(<Settings />)
    expect(await screen.findByText('Off in iPhone Settings')).toBeTruthy()
    await fireEvent.press(screen.getByText('Open iPhone Settings'))
    expect(open).toHaveBeenCalled()
  })

  it.each([
    ['ask', 'Off', 'Turn on'],
    ['lost', 'Not connected', 'Try again'],
  ] as const)('%s: says %s, and the button puts it right', async (state, words, button) => {
    mockPush = state
    await render(<Settings />)
    expect(await screen.findByText(words)).toBeTruthy()
    mockPush = 'on'
    await fireEvent.press(screen.getByText(button))
    expect(mockPushState).toHaveBeenLastCalledWith('me', true)
    expect(await screen.findByText('On')).toBeTruthy()
  })

  it('asks the OS when a reminder is switched on while undetermined', async () => {
    mockPush = 'ask'
    await render(<Settings />)
    await screen.findByText('Turn on')
    fireEvent(screen.getAllByRole('switch')[0], 'valueChange', true)
    await waitFor(() => expect(mockPushState).toHaveBeenCalledWith('me', true))
  })
})

describe('Settings: time pickers', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockPush = 'ask'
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
    await render(<Settings />)
    expect(await screen.findByText('8:00 PM')).toBeTruthy()
    expect(screen.getByText('10:00 PM')).toBeTruthy()
    expect(screen.getByText('7:00 AM')).toBeTruthy()
  })

  it('changes the reminder hour from the wheel', async () => {
    await render(<Settings />)
    await fireEvent.press(await screen.findByLabelText('Reminder time, 8:00 PM'))
    await adjust('Reminder time', 'increment')
    expect(mockMutate).toHaveBeenCalledWith({ reminder_hour: 21 }, expect.anything())
  })

  it('changes quiet hours start and end', async () => {
    await render(<Settings />)
    await fireEvent.press(await screen.findByLabelText('Quiet hours from, 10:00 PM'))
    await adjust('Quiet hours from', 'decrement')
    expect(mockMutate).toHaveBeenCalledWith({ quiet_start: 21 }, expect.anything())
    await fireEvent.press(screen.getByLabelText('Quiet hours until, 7:00 AM'))
    await adjust('Quiet hours until', 'increment')
    expect(mockMutate).toHaveBeenCalledWith({ quiet_end: 8 }, expect.anything())
  })
})

describe('Settings: failures', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockMutate.mockReset()
    mockPush = 'ask'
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
    await render(<Settings />)
    await fireEvent.press(await screen.findByText('Try again'))
    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('tells the user when a toggle could not be saved', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    mockMutate.mockImplementation(((_patch: unknown, opts: { onError?: () => void }) =>
      opts.onError?.()) as never)
    await render(<Settings />)
    await screen.findByText('Daily reading reminder')
    fireEvent(screen.getAllByRole('switch')[1], 'valueChange', false)
    expect(mockMutate).toHaveBeenCalledWith({ circle_activity: false }, expect.anything())
    expect(alert).toHaveBeenCalledWith('Could not save', expect.any(String))
  })

  it('shows the error when sign out fails', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    mockSignOut.mockResolvedValue({ error: new Error('offline') })
    await render(<Settings />)
    fireEvent.press(await screen.findByText('Sign out'))
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Error signing out', 'offline'))
  })
})

describe('Settings: reading section', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetTranslation.mockReturnValue('web')
  })

  it('lists the current translation and saves a new one for the Bible screen', async () => {
    await render(<Settings />)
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
    mockGetTranslation.mockReturnValue('asv')
    await render(<Settings />)
    expect(
      screen.getByLabelText('American Standard Version').props.accessibilityState,
    ).toMatchObject({ selected: true })
  })
})

describe('Get help', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHelpEmail = 'help@example.com'
  })
  afterEach(() => void (mockHelpEmail = null))

  it('is not there without an address', async () => {
    mockHelpEmail = ''
    await render(<Settings />)
    expect(screen.queryByText('Get help')).toBeNull()
  })

  it('opens an email with the app, the phone and the user id, and nothing else about the player', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await render(<Settings />)
    await fireEvent.press(screen.getByText('Get help'))
    const [to, query] = String(open.mock.calls[0][0]).split('?')
    expect(to).toBe('mailto:help@example.com')
    expect(decodeURIComponent(query)).toBe(
      'subject=Biblemates&body=\n\n\nApp 1.0.0 (42)\nPhone: iPhone 15\niOS 19.1\nUser: me',
    )
    expect(mockCopy).not.toHaveBeenCalled()
  })

  it('without a mail app copies the address and says so', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'))
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    await render(<Settings />)
    await fireEvent.press(screen.getByText('Get help'))
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        'No mail app found',
        'We copied our address: help@example.com',
      ),
    )
    expect(mockCopy).toHaveBeenCalledWith('help@example.com')
  })
})

describe('Settings: the subscription', () => {
  it('says it is active, with Manage and Restore, and sells nothing', async () => {
    await render(<Settings />)
    expect(screen.getByText('Biblemates Pro: active')).toBeTruthy()
    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)
    expect(names.indexOf('Restore purchases') - names.indexOf('Manage')).toBe(1)
    await fireEvent.press(screen.getByLabelText('Manage'))
    expect(mockManage).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/plans|upgrade|trial/i)).toBeNull()
  })
})
