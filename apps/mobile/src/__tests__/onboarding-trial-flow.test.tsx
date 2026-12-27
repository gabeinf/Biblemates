// Screen tests for steps 13 and 14: sending the invites, and the free trial that opens the app.
// Lives outside app/ so expo-router does not bundle it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { getDraft, resetDraftCacheForTests, updateDraft } from '../lib/onboarding-draft'
import { clearWelcome, setWelcome } from '../lib/welcome-store'
import SendInvites from '../app/(auth)/onboarding/13'
import FreeTrial from '../app/(auth)/onboarding/14'

const mockPush = jest.fn()
const mockReplace = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, push: mockPush }) }))
jest.mock('../hooks/use-onboarding', () => ({
  useOnboardingNav: () => ({
    step: 13,
    goNext: () => mockPush('/onboarding/14'),
    goBack: jest.fn(),
  }),
}))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', {
      testID: 'sheep-art',
      accessibilityLabel: `sheep ${mood}`,
    }),
}))
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'u1' }) }))

// ---- 13
let mockCircle: { data?: { invite_code: string; name: string }; isError: boolean } = {
  isError: false,
}
const mockRefetch = jest.fn()
jest.mock('../hooks/queries', () => ({
  useAppConfig: () => ({ install_url: 'https://get.example', help_email: null }),
  useMyCircle: () => ({ ...mockCircle, refetch: mockRefetch }),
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

// ---- 14
const mockLoad = jest.fn<(u: string | null) => Promise<any>>()
const mockPurchase = jest.fn<(p: any) => Promise<boolean>>()
const mockRestore = jest.fn<() => Promise<boolean>>()
let mockTail = true
jest.mock('../lib/purchases', () => ({
  loadTrialOffer: (u: string | null) => mockLoad(u),
  purchase: (p: any) => mockPurchase(p),
  restore: () => mockRestore(),
  termsUrl: () => 'https://terms.example',
  privacyUrl: () => 'https://privacy.example',
}))
jest.mock('../lib/onboarding-tail', () => ({
  setOnboardingTail: (v: boolean) => void (mockTail = v),
}))
const mockTrack = jest.fn()
jest.mock('../lib/analytics', () => ({ track: (e: string) => mockTrack(e) }))

const product = (intro: boolean) => ({
  identifier: 'yearly.product',
  priceString: '$29.99',
  subscriptionPeriod: 'P1Y',
  pricePerMonth: 2.5,
  pricePerMonthString: '$2.50',
  title: 'Yearly',
  introPrice: intro ? { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 } : null,
})
const ready = (eligible: boolean) => ({
  state: 'ready',
  pkg: { identifier: '$rc_annual', product: product(true) },
  introEligible: eligible ? ['yearly.product'] : [],
})

beforeEach(() => {
  resetDraftCacheForTests()
  clearWelcome()
  mockPush.mockReset()
  mockReplace.mockReset()
  mockTrack.mockReset()
  mockTail = true
  mockCircle = { data: { invite_code: '4F9K2A7C', name: 'The Sunday Crew' }, isError: false }
  mockRefetch.mockReset()
  mockSetString.mockReset().mockResolvedValue()
  mockSend.mockReset().mockResolvedValue('sent')
  mockShare.mockReset().mockResolvedValue('sent')
  mockLoad.mockReset()
  mockPurchase.mockReset()
  mockRestore.mockReset()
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

  it('"Send invites" sends everyone, then becomes Continue, which opens the trial', async () => {
    updateDraft({ friends })
    await render(<SendInvites />)
    await fireEvent.press(screen.getByTestId('send-invites'))
    await waitFor(() => expect(screen.getAllByText('Sent ✓')).toHaveLength(2))
    expect(mockSend).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Continue')).toBeTruthy()
    expect(screen.queryByText('Skip for now')).toBeNull()
    await fireEvent.press(screen.getByTestId('send-invites'))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/14')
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

  it('"Skip for now" goes on to the trial', async () => {
    updateDraft({ friends })
    await render(<SendInvites />)
    await fireEvent.press(screen.getByTestId('skip'))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/14')
  })
})

describe('14 · Free trial', () => {
  it('eligible: a store-priced timeline, "No payment due now", and no close button', async () => {
    mockLoad.mockResolvedValue(ready(true))
    await render(<FreeTrial />)
    expect(await screen.findByText('Start 7-day free trial')).toBeTruthy()
    expect(screen.getByText('Start your free week')).toBeTruthy()
    expect(screen.getByText('No payment due now')).toBeTruthy()
    expect(screen.getByText('Today')).toBeTruthy()
    expect(screen.getByText('Day 5')).toBeTruthy()
    expect(screen.getByText('Day 7')).toBeTruthy()
    expect(screen.getByText(/Billed \$29\.99 a year/)).toBeTruthy() // from the package, never hard-coded
    expect(screen.queryByLabelText(/close/i)).toBeNull()
    expect(screen.getByText('Restore purchases')).toBeTruthy()
    expect(screen.getByText('Terms')).toBeTruthy()
    expect(screen.getByText('Privacy')).toBeTruthy()
  })

  it('not intro-eligible: "Subscribe" with the price, no timeline, no "No payment due now"', async () => {
    mockLoad.mockResolvedValue(ready(false))
    await render(<FreeTrial />)
    expect(await screen.findByText('Subscribe · $29.99 a year')).toBeTruthy()
    expect(screen.queryByTestId('timeline')).toBeNull()
    expect(screen.queryByText('No payment due now')).toBeNull()
  })

  it('a started trial opens Today, drops the draft and closes the onboarding tail', async () => {
    updateDraft({ circleName: 'The Flock' })
    mockLoad.mockResolvedValue(ready(true))
    mockPurchase.mockResolvedValue(true)
    await render(<FreeTrial />)
    await fireEvent.press(await screen.findByText('Start 7-day free trial'))
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/today'))
    expect(mockTail).toBe(false)
    expect(getDraft()).toEqual({})
    expect(mockTrack).toHaveBeenCalledWith('trial_started')
  })

  it('leads to the Circle tab when the circle they signed up for was full', async () => {
    setWelcome('Ruth', 'full')
    mockLoad.mockResolvedValue({ state: 'open' })
    await render(<FreeTrial />)
    await fireEvent.press(await screen.findByTestId('start-trial'))
    expect(mockReplace).toHaveBeenCalledWith('/circle')
  })

  it('backing out of the store sheet keeps them here; a store error says so', async () => {
    mockLoad.mockResolvedValue(ready(true))
    mockPurchase.mockResolvedValueOnce(false)
    await render(<FreeTrial />)
    await fireEvent.press(await screen.findByText('Start 7-day free trial'))
    await waitFor(() => expect(mockPurchase).toHaveBeenCalledTimes(1))
    expect(mockReplace).not.toHaveBeenCalled()
    mockPurchase.mockRejectedValueOnce(new Error('Payment declined'))
    await fireEvent.press(screen.getByText('Start 7-day free trial'))
    expect(await screen.findByText('Payment declined')).toBeTruthy()
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('an existing subscriber goes straight in', async () => {
    mockLoad.mockResolvedValue({ state: 'active' })
    await render(<FreeTrial />)
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/today'))
  })

  it('no store key: fails open with a plain Continue', async () => {
    mockLoad.mockResolvedValue({ state: 'open' })
    await render(<FreeTrial />)
    await fireEvent.press(await screen.findByText('Continue'))
    expect(mockReplace).toHaveBeenCalledWith('/today')
    expect(mockTrack).toHaveBeenCalledWith('trial_fail_open')
  })

  it('an offering that will not load is retried once, then offers Try again and Continue', async () => {
    mockLoad.mockResolvedValue({ state: 'failed' })
    await render(<FreeTrial />)
    expect(await screen.findByText('Try again')).toBeTruthy()
    expect(mockLoad).toHaveBeenCalledTimes(2)
    mockLoad.mockResolvedValue(ready(true))
    await fireEvent.press(screen.getByText('Try again'))
    expect(await screen.findByText('Start 7-day free trial')).toBeTruthy()
  })

  it('"Continue" after a failed load fails open and records it', async () => {
    mockLoad.mockResolvedValue({ state: 'failed' })
    await render(<FreeTrial />)
    await fireEvent.press(await screen.findByText('Continue'))
    expect(mockReplace).toHaveBeenCalledWith('/today')
    expect(mockTrack).toHaveBeenCalledWith('trial_fail_open')
  })

  it('Restore purchases leads into the app when it finds one, and says so when it does not', async () => {
    mockLoad.mockResolvedValue(ready(true))
    mockRestore.mockResolvedValueOnce(false)
    await render(<FreeTrial />)
    await fireEvent.press(await screen.findByText('Restore purchases'))
    expect(await screen.findByText(/couldn’t find a subscription/)).toBeTruthy()
    expect(mockReplace).not.toHaveBeenCalled()
    mockRestore.mockResolvedValueOnce(true)
    await fireEvent.press(screen.getByText('Restore purchases'))
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/today'))
  })
})
