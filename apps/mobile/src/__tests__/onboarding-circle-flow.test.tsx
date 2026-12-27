// Screen tests for steps 8 to 11: the circle fork, naming a circle, picking friends from the contacts, and joining with a code.
// Lives outside app/ so expo-router does not bundle it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { getDraft, resetDraftCacheForTests, updateDraft } from '../lib/onboarding-draft'
import Fork from '../app/(auth)/onboarding/8'
import NameCircle from '../app/(auth)/onboarding/9'
import InviteFriends from '../app/(auth)/onboarding/10'
import JoinWithCode from '../app/(auth)/onboarding/11'

const mockPush = jest.fn()
const mockBack = jest.fn()
let mockStep = 8
let mockParams: { code?: string } = {}
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: mockPush }),
}))
jest.mock('../hooks/use-onboarding', () => ({
  useOnboardingNav: () => ({
    step: mockStep,
    goNext: (a?: object) => {
      const { nextStep } = require('../lib/onboarding-flow')
      const { getDraft, updateDraft } = require('../lib/onboarding-draft')
      const draft = updateDraft(a ?? {})
      mockPush(`/onboarding/${nextStep(mockStep, draft.path)}`)
    },
    goBack: () => mockBack(),
  }),
}))
jest.mock('../components/ui/LambView', () => ({
  LambView: ({ mood }: { mood: string }) =>
    require('react').createElement('View', {
      testID: 'sheep-art',
      accessibilityLabel: `sheep ${mood}`,
    }),
}))
const mockLoadContacts = jest.fn<() => Promise<any>>()
jest.mock('../lib/contacts', () => ({
  ...jest.requireActual<object>('../lib/contacts'),
  loadContacts: () => mockLoadContacts(),
}))
const mockPreview = jest.fn<(code: string) => Promise<any>>()
jest.mock('../services/circles', () => ({ previewCircle: (c: string) => mockPreview(c) }))

beforeEach(() => {
  jest.useFakeTimers()
  resetDraftCacheForTests()
  mockPush.mockClear()
  mockBack.mockClear()
  mockLoadContacts.mockReset()
  mockPreview.mockReset()
  mockParams = {}
})

describe('8 · Circle fork', () => {
  beforeEach(() => {
    mockStep = 8
  })

  it('two cards and nothing else: start a circle, or join with a code', async () => {
    await render(<Fork />)
    expect(screen.getByText('Reading is better together')).toBeTruthy()
    expect(screen.getByText('Start a circle')).toBeTruthy()
    expect(screen.getByText('Join with a code')).toBeTruthy()
    expect(screen.getByTestId('sheep-art').props.accessibilityLabel).toBe('sheep encouraging')
    // the back chevron and the two cards
    expect(screen.getAllByRole('button')).toHaveLength(3)
  })

  it('"Start a circle" sets the create path and opens step 9', async () => {
    await render(<Fork />)
    await fireEvent.press(screen.getByTestId('start-circle'))
    expect(getDraft().path).toBe('create')
    expect(mockPush).toHaveBeenCalledWith('/onboarding/9')
  })

  it('"Join with a code" sets the join path and opens step 11', async () => {
    await render(<Fork />)
    await fireEvent.press(screen.getByTestId('join-circle'))
    expect(getDraft().path).toBe('join')
    expect(mockPush).toHaveBeenCalledWith('/onboarding/11')
  })

  it('the chevron goes back', async () => {
    await render(<Fork />)
    await fireEvent.press(screen.getByTestId('back'))
    expect(mockBack).toHaveBeenCalled()
  })
})

describe('9 · Name your circle', () => {
  beforeEach(() => {
    mockStep = 9
    updateDraft({ path: 'create' })
  })

  it('Next waits for a name; the suggestions fill it; the days default to five', async () => {
    await render(<NameCircle />)
    expect(screen.getByTestId('next').props.accessibilityState.disabled).toBe(true)
    expect(screen.getByLabelText('5').props.accessibilityState.checked).toBe(true)
    for (const t of ['The Flock', 'Morning Light', 'Sunday Crew', 'Iron Sharpens'])
      expect(screen.getByText(t)).toBeTruthy()
    await fireEvent.press(screen.getByText('Morning Light'))
    expect(screen.getByLabelText('Circle name').props.value).toBe('Morning Light')
    expect(screen.getByTestId('next').props.accessibilityState.disabled).toBe(false)
  })

  it('a name is capped at 24 characters', async () => {
    await render(<NameCircle />)
    expect(screen.getByLabelText('Circle name').props.maxLength).toBe(24)
    await fireEvent.changeText(screen.getByLabelText('Circle name'), 'x'.repeat(40))
    expect(screen.getByLabelText('Circle name').props.value).toHaveLength(24)
  })

  it('Next saves the name and the days, and opens step 10', async () => {
    await render(<NameCircle />)
    await fireEvent.changeText(screen.getByLabelText('Circle name'), '  The Flock ')
    await fireEvent.press(screen.getByLabelText('7'))
    await fireEvent.press(screen.getByTestId('next'))
    expect(getDraft()).toEqual(expect.objectContaining({ circleName: 'The Flock', daysPerWeek: 7 }))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/10')
  })
})

describe('10 · Invite friends', () => {
  const people = [
    { id: '1', name: 'Anna Kim', phone: '555-0101' },
    { id: '2', name: 'Caleb Rivers', phone: '555-0102' },
    { id: '3', name: 'Daniel Cho' },
  ]
  beforeEach(() => {
    mockStep = 10
    updateDraft({ path: 'create', circleName: 'The Flock' })
  })

  it('does not ask the OS for anything until "Allow contacts" is tapped', async () => {
    await render(<InviteFriends />)
    expect(screen.getByText('Find friends in your contacts')).toBeTruthy()
    expect(mockLoadContacts).not.toHaveBeenCalled()
    expect(screen.getByTestId('continue').props.accessibilityState.disabled).toBe(true)
  })

  it('granted: an alphabetical list with checkboxes; the footer counts the picks', async () => {
    mockLoadContacts.mockResolvedValue({ status: 'granted', friends: people })
    await render(<InviteFriends />)
    await fireEvent.press(screen.getByTestId('allow-contacts'))
    expect(await screen.findByText('Anna Kim')).toBeTruthy()
    expect(screen.getByText('555-0101')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('friend-1'))
    expect(screen.getByText('Continue with 1 friend')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('friend-3'))
    expect(screen.getByText('Continue with 2 friends')).toBeTruthy()
    expect(screen.queryByText('Skip for now')).toBeNull()
    await fireEvent.press(screen.getByTestId('continue'))
    expect(getDraft().friends).toEqual([people[0], people[2]])
    expect(mockPush).toHaveBeenCalledWith('/onboarding/12')
  })

  it('"Skip for now" keeps no friends and moves on', async () => {
    await render(<InviteFriends />)
    await fireEvent.press(screen.getByTestId('skip'))
    expect(getDraft().friends).toEqual([])
    expect(mockPush).toHaveBeenCalledWith('/onboarding/12')
  })

  it('denied: a short note and a way to share a link instead', async () => {
    mockLoadContacts.mockResolvedValue({ status: 'denied' })
    await render(<InviteFriends />)
    await fireEvent.press(screen.getByTestId('allow-contacts'))
    expect(await screen.findByTestId('contacts-denied')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('share-instead'))
    expect(getDraft().friends).toEqual([])
    expect(mockPush).toHaveBeenCalledWith('/onboarding/12')
  })

  it('unavailable (no contacts on this device) takes the same path', async () => {
    mockLoadContacts.mockResolvedValue({ status: 'unavailable' })
    await render(<InviteFriends />)
    await fireEvent.press(screen.getByTestId('allow-contacts'))
    expect(await screen.findByText('Share a link instead')).toBeTruthy()
  })
})

describe('11 · Join with a code', () => {
  beforeEach(() => {
    mockStep = 11
    updateDraft({ path: 'join' })
  })
  const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Invite code'), text)
  const settle = () => act(async () => void jest.advanceTimersByTime(400))

  it('looks nothing up until the code has a valid shape, and keeps Join disabled', async () => {
    await render(<JoinWithCode />)
    await type('4f9k') // k is not a hex character: dropped; four characters is too short
    await settle()
    expect(mockPreview).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Invite code').props.value).toBe('4F9')
    expect(screen.getByTestId('join').props.accessibilityState.disabled).toBe(true)
  })

  it('a found circle shows the green chip and enables Join', async () => {
    mockPreview.mockResolvedValue({ name: 'Sunday Crew', members: 3 })
    await render(<JoinWithCode />)
    await type('4f9a2c7e')
    expect(screen.getByLabelText('Invite code').props.value).toBe('4F9A2C7E')
    await settle()
    expect(mockPreview).toHaveBeenCalledWith('4F9A2C7E')
    expect(await screen.findByText('Found: Sunday Crew · 3 sheep')).toBeTruthy()
    expect(screen.getByTestId('join').props.accessibilityState.disabled).toBe(false)
    await fireEvent.press(screen.getByTestId('join'))
    expect(getDraft()).toEqual(
      expect.objectContaining({ path: 'join', inviteCode: '4F9A2C7E', circleName: 'Sunday Crew' }),
    )
    expect(mockPush).toHaveBeenCalledWith('/onboarding/12')
  })

  it('a full circle says so before joining, and leads to starting one', async () => {
    mockPreview.mockResolvedValue({ name: 'Sunday Crew', members: 6 })
    await render(<JoinWithCode />)
    await type('4F9A2C7E')
    await settle()
    expect(
      await screen.findByText('This circle is full. Start your own, or ask for another code.'),
    ).toBeTruthy()
    expect(screen.queryByTestId('join')).toBeNull()
    expect(screen.queryByTestId('found')).toBeNull()
    await fireEvent.press(screen.getByTestId('start-own'))
    expect(getDraft()).toMatchObject({ path: 'create' })
    expect(getDraft().inviteCode).toBeUndefined()
    expect(mockPush).toHaveBeenCalledWith('/onboarding/9')
  })

  it('a closed circle says so, and leads to starting one', async () => {
    mockPreview.mockRejectedValue(new Error('This circle is not taking new people right now.'))
    await render(<JoinWithCode />)
    await type('4F9A2C7E')
    await settle()
    expect(await screen.findByText('This circle is not taking new people right now.')).toBeTruthy()
    expect(screen.queryByTestId('join')).toBeNull()
    await fireEvent.press(screen.getByTestId('start-own'))
    expect(mockPush).toHaveBeenCalledWith('/onboarding/9')
  })

  it('a replaced code says so, and another one can be typed', async () => {
    mockPreview.mockRejectedValueOnce(new Error('This code no longer works. Ask for a new one.'))
    await render(<JoinWithCode />)
    await type('4F9A2C7E')
    await settle()
    expect(await screen.findByText('This code no longer works. Ask for a new one.')).toBeTruthy()
    expect(screen.getByTestId('join').props.accessibilityState.disabled).toBe(true)
    mockPreview.mockResolvedValue({ name: 'Sunday Crew', members: 3 })
    await type('4F9A2C7F')
    await settle()
    expect(await screen.findByTestId('found')).toBeTruthy()
  })

  it('five sheep: there is one seat left', async () => {
    mockPreview.mockResolvedValue({ name: 'Sunday Crew', members: 5 })
    await render(<JoinWithCode />)
    await type('4F9A2C7E')
    await settle()
    expect(await screen.findByTestId('found')).toBeTruthy()
    expect(screen.getByTestId('join').props.accessibilityState.disabled).toBe(false)
  })

  it('a wrong code says so in words and cannot be joined', async () => {
    mockPreview.mockResolvedValue(null)
    await render(<JoinWithCode />)
    await type('AAAAAA')
    await settle()
    expect(await screen.findByText(/couldn’t find a circle with that code/)).toBeTruthy()
    expect(screen.getByTestId('join').props.accessibilityState.disabled).toBe(true)
  })

  it('a failed lookup is a friendly message, never a blank screen', async () => {
    mockPreview.mockRejectedValue(new Error('network'))
    await render(<JoinWithCode />)
    await type('AAAAAA')
    await settle()
    expect(await screen.findByText(/couldn’t check that code/)).toBeTruthy()
    expect(screen.getByTestId('join').props.accessibilityState.disabled).toBe(true)
  })

  it('a code in the link (…/onboarding/11?code=…) fills the field', async () => {
    mockParams = { code: 'f3a9c1' }
    mockPreview.mockResolvedValue({ name: 'Home', members: 1 })
    await render(<JoinWithCode />)
    expect(screen.getByLabelText('Invite code').props.value).toBe('F3A9C1')
    await settle()
    expect(await screen.findByText('Found: Home · 1 sheep')).toBeTruthy()
  })
})
