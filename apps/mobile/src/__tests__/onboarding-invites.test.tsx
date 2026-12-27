// Screen tests for step 13: sending the invites, the last step before the app.
// Lives outside app/ so expo-router does not bundle it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { resetDraftCacheForTests, updateDraft } from '../lib/onboarding-draft'
import SendInvites from '../app/(auth)/onboarding/13'

const mockFinish = jest.fn()
jest.mock('../lib/finish-onboarding', () => ({ finishOnboarding: () => mockFinish() }))
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', {
      testID: 'sheep-art',
      accessibilityLabel: `sheep ${mood}`,
    }),
}))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'u1' }) }))

let mockCircle: { data?: { invite_code: string; name: string }; isError: boolean } = {
  isError: false,
}
const mockRefetch = jest.fn()
jest.mock('../hooks/queries', () => ({
  useMyCircle: () => ({ ...mockCircle, refetch: mockRefetch }),
  useAppConfig: () => ({ install_url: 'https://get.example', help_email: null }),
}))
const mockSetString = jest.fn<(s: string) => Promise<void>>()
jest.mock('expo-clipboard', () => ({ setStringAsync: (s: string) => mockSetString(s) }))
const mockSend = jest.fn<(f: any, m: string) => Promise<string>>()
const mockShare = jest.fn<(m: string) => Promise<string>>()
jest.mock('../lib/invites', () => ({
  ...jest.requireActual<object>('../lib/invites'),
  sendInvite: (f: any, m: string) => mockSend(f, m),
  shareInvite: (m: string) => mockShare(m),
}))

beforeEach(() => {
  resetDraftCacheForTests()
  mockFinish.mockReset()
  mockCircle = { data: { invite_code: '4F9K2A7C', name: 'The Sunday Crew' }, isError: false }
  mockRefetch.mockReset()
  mockSetString.mockReset().mockResolvedValue()
  mockSend.mockReset().mockResolvedValue('sent')
  mockShare.mockReset().mockResolvedValue('sent')
})

describe('13 · Send your invites', () => {
  const friends = [
    { id: '1', name: 'Ruth Ames', phone: '555-0101' },
    { id: '2', name: 'Sam Okafor', phone: '555-0102' },
  ]

  it('shows the real code of the new circle, and copies it on tap', async () => {
    await render(<SendInvites />)
    expect(screen.getByText('4F9K2A7C')).toBeTruthy()
    expect(screen.getByText('The Sunday Crew is live. Share this code with friends:')).toBeTruthy()
    expect(mockRefetch).toHaveBeenCalled() // read fresh, not from a cache
    await fireEvent.press(screen.getByTestId('invite-code'))
    expect(mockSetString).toHaveBeenCalledWith('4F9K2A7C')
    expect(await screen.findByText('COPIED!')).toBeTruthy()
  })

  it('Send turns into "Sent ✓" per friend, with the circle name, code and where to get the app in the message', async () => {
    updateDraft({ friends })
    await render(<SendInvites />)
    await fireEvent.press(screen.getByTestId('send-1'))
    expect(mockSend).toHaveBeenCalledTimes(1)
    const message = mockSend.mock.calls[0][1]
    expect(message).toContain('The Sunday Crew')
    expect(message).toContain('4F9K2A7C')
    expect(message).toContain('https://get.example')
    expect(await screen.findByText('Sent ✓')).toBeTruthy()
    expect(screen.getByText('Send invites')).toBeTruthy() // one friend is still waiting
  })

  it('"Send invites" sends everyone, then becomes Continue, which opens the app', async () => {
    updateDraft({ friends })
    await render(<SendInvites />)
    await fireEvent.press(screen.getByTestId('send-invites'))
    await waitFor(() => expect(screen.getAllByText('Sent ✓')).toHaveLength(2))
    expect(mockSend).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Continue')).toBeTruthy()
    expect(screen.queryByText('Skip for now')).toBeNull()
    await fireEvent.press(screen.getByTestId('send-invites'))
    expect(mockFinish).toHaveBeenCalled()
  })

  it('a cancelled text stops the run and leaves that friend unsent', async () => {
    updateDraft({ friends })
    mockSend.mockResolvedValueOnce('cancelled')
    await render(<SendInvites />)
    await fireEvent.press(screen.getByTestId('send-invites'))
    await waitFor(() => expect(mockSend).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('Sent ✓')).toBeNull()
    expect(screen.getByText('Send invites')).toBeTruthy()
  })

  it('with nobody picked the primary shares the link through the share sheet', async () => {
    await render(<SendInvites />)
    await fireEvent.press(screen.getByText('Share invite link'))
    expect(mockShare).toHaveBeenCalledWith(expect.stringContaining('4F9K2A7C'))
    expect(await screen.findByText('Continue')).toBeTruthy()
  })

  it('"Skip for now" opens the app', async () => {
    updateDraft({ friends })
    await render(<SendInvites />)
    await fireEvent.press(screen.getByTestId('skip'))
    expect(mockFinish).toHaveBeenCalledTimes(1)
  })
})
