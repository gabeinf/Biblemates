// Nothing a player writes leaves the phone before they allowed it (issue #426).
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Alert } from 'react-native'
import { MOODS } from '@biblemates/shared'
import Chat from '../app/(main)/chat'
import { allowChat, chatAllowed } from '../lib/chat-consent'
import { sendAsk } from '../services/chat'

const mockRouter = {
  navigate: jest.fn(),
  setParams: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: () => mockBehind,
}
let mockBehind = true
let mockParams: { id?: string } = {}
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}))
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}))
jest.mock('../lib/pro', () => ({ refreshPro: jest.fn() }))
jest.mock('../lib/purchases', () => ({ privacyUrl: () => mockPrivacy }))
let mockPrivacy: string | null = null
jest.mock('../services/chat', () => ({ sendAsk: jest.fn() }))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
jest.mock('../lib/online', () => ({ useIsOnline: () => true, checkOnline: jest.fn() }))
let mockUser = 'u0'
jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: mockUser }) }))
const mockSaved = new Map<string, string>()
let mockFull = false
jest.mock('../lib/pasture-storage', () => ({
  readLocal: (k: string) => mockSaved.get(k) ?? null,
  writeLocal: (k: string, v: string) => !mockFull && !!mockSaved.set(k, v),
}))
jest.mock('../hooks/queries', () => ({
  qk: { conversations: ['c'], messages: (id: string) => ['m', id] },
  useConversationMessages: () => ({
    data: [{ id: 'm1', role: 'user', content: 'An old question', citations: [], crisis: false }],
    isPending: false,
  }),
}))

const ask = sendAsk as jest.MockedFunction<typeof sendAsk>
const NOTE = 'Written by AI. Check the verses.'
let n = 0
beforeEach(() => {
  jest.clearAllMocks()
  mockUser = `u${++n}` // what is known is kept per account: each test has its own
  mockSaved.clear()
  mockParams = {}
  mockBehind = true
  mockPrivacy = null
  mockFull = false
  ask.mockResolvedValue({
    requestId: 'r',
    conversationId: 'conv',
    text: 'Be still.',
    citations: [],
    crisis: false,
  } as never)
})

describe('Scripture chat before it was allowed', () => {
  it('shows the card, with no feeling to tap and nowhere to write', async () => {
    await render(<Chat />)
    expect(screen.getByRole('header', { name: 'Before you ask' })).toBeTruthy()
    expect(
      screen.getByText(
        "Answers here are written by AI. What you write in this chat is sent to Anthropic and OpenAI to find verses and answer you. We don't add your name or email. AI can be wrong, so check the verses yourself.",
      ),
    ).toBeTruthy()
    expect(screen.getAllByLabelText('A lamb')).toHaveLength(1)
    expect(screen.queryByPlaceholderText('Message')).toBeNull()
    expect(screen.queryByText(MOODS[0].label)).toBeNull()
    expect(screen.queryByText('Privacy policy')).toBeNull()
    expect(ask).not.toHaveBeenCalled()
  })

  it('links to the privacy policy when there is one', async () => {
    mockPrivacy = 'https://p.example'
    await render(<Chat />)
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toBeTruthy()
  })

  it('opens the chat, and only then sends', async () => {
    await render(<Chat />)
    await fireEvent.press(screen.getByRole('button', { name: "OK, let's talk" }))
    expect(screen.getByText('How are you feeling?')).toBeTruthy()
    expect(screen.getByText(NOTE)).toBeTruthy()
    expect(ask).not.toHaveBeenCalled()
    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'Help me rest')
    await fireEvent.press(screen.getByLabelText('Send'))
    expect(await screen.findByText('Be still.')).toBeTruthy()
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it('a double tap on "OK" does not send the feeling that appears under it', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000)
    await render(<Chat />)
    await fireEvent.press(screen.getByRole('button', { name: "OK, let's talk" }))
    const feeling = screen.getByText(MOODS[0].label)
    now.mockReturnValue(1_000_200)
    await fireEvent.press(feeling)
    expect(ask).not.toHaveBeenCalled()
    now.mockReturnValue(1_002_000)
    await fireEvent.press(feeling)
    expect(ask).toHaveBeenCalledTimes(1)
    now.mockRestore()
  })

  it.each([
    [true, 'back', []],
    [false, 'replace', ['/today']],
  ] as const)('"Not now" leaves (something behind it: %s)', async (behind, way, args) => {
    mockBehind = behind
    await render(<Chat />)
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' })) // a double tap goes back once
    expect(mockRouter[way]).toHaveBeenCalledTimes(1)
    expect(mockRouter[way]).toHaveBeenCalledWith(...args)
    expect(chatAllowed(mockUser)).toBe(false)
  })

  it('an old chat can be read; the card is one tap away, and "Not now" goes back to reading', async () => {
    mockParams = { id: 'conv1' }
    await render(<Chat />)
    expect(screen.getByText('An old question')).toBeTruthy()
    expect(screen.queryByPlaceholderText('Message')).toBeNull()
    expect(screen.getByText(NOTE)).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Before you ask' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))
    expect(mockRouter.back).not.toHaveBeenCalled()
    expect(screen.getByText('An old question')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Before you ask' }))
    await fireEvent.press(screen.getByRole('button', { name: "OK, let's talk" }))
    expect(screen.getByText('An old question')).toBeTruthy()
    expect(screen.getByPlaceholderText('Message')).toBeTruthy()
  })

  it('taken back while the chat is open: the card again, and what was typed is not lost', async () => {
    allowChat(mockUser, true)
    await render(<Chat />)
    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'Half a thought')
    await act(async () => allowChat(mockUser, false))
    expect(screen.getByText('Before you ask')).toBeTruthy()
    expect(screen.queryByPlaceholderText('Message')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: "OK, let's talk" }))
    expect(screen.getByDisplayValue('Half a thought')).toBeTruthy()
    expect(ask).not.toHaveBeenCalled()
  })
})

describe('What was chosen', () => {
  it('is kept for this account only', () => {
    allowChat('ruth', true)
    expect(chatAllowed('ruth')).toBe(true)
    expect(chatAllowed('caleb')).toBe(false)
    expect(chatAllowed(null)).toBe(false)
    expect([...mockSaved]).toEqual([['chat-ai:v1:ruth', 'yes']])
  })

  it('that could not be saved is never a yes, and a no counts at once', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    mockFull = true
    allowChat('naomi', true)
    expect(chatAllowed('naomi')).toBe(false)
    expect(alert).toHaveBeenCalledWith('Could not save', 'Try again.')
    mockFull = false
    allowChat('naomi', true)
    mockFull = true
    allowChat('naomi', false)
    expect(chatAllowed('naomi')).toBe(false)
  })
})
