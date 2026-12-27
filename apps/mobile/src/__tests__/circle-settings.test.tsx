// "Your circle" in Settings and what only its owner can do there, with the real query hooks over a small fake of the server.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'
import { CircleSettings } from '../components/settings/CircleSettings'
import type { CircleChange } from '../services/circles'

const ME = 'u0'
type Server = {
  circle: Record<string, unknown> | null
  people: { user_id: string; role: string; name: string }[]
}
let mockServer: Server
let mockFails: string | null = null
const mockSent = jest.fn()
const mockNavigate = jest.fn()
const mockShare = jest.fn()
const mockCopy = jest.fn<(s: string) => Promise<boolean>>(async () => true)

jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockNavigate }) }))
jest.mock('expo-clipboard', () => ({ setStringAsync: (s: string) => mockCopy(s) }))
jest.mock('../lib/invites', () => ({
  inviteText: (n: string, c: string) => `${n} ${c}`,
  shareInvite: async (m: string) => mockShare(m),
}))
jest.mock('../lib/supabase', () => ({ supabase: {} }))
jest.mock('../services/notifications', () => ({}))
jest.mock('../hooks/use-paywall', () => ({}))
jest.mock('../hooks/use-auth-context', () => ({
  useAuthContext: () => ({ userId: 'u0' }),
  useUserId: () => 'u0',
}))
jest.mock('../hooks/use-my-look', () => ({
  useMyLook: () =>
    jest.requireActual<typeof import('../lib/sheepLook')>('../lib/sheepLook').DEFAULT_LOOK,
  useLooks: () => ({}),
}))
jest.mock('../services/circles', () => ({
  getMyCircle: async () => mockServer.circle,
  getMembers: async () =>
    mockServer.people.map((p) => ({ ...p, profile: { display_name: p.name } })),
  leaveCircle: async () => {
    if (mockFails) throw new Error(mockFails)
    mockServer.circle = null
  },
  changeCircle: async (c: CircleChange) => {
    mockSent(c)
    if (mockFails) throw new Error(mockFails)
    const was = mockServer.circle
    if (c.do === 'rename') mockServer.circle = { ...was, name: c.name }
    if (c.do === 'open') mockServer.circle = { ...was, open: c.open }
    if (c.do === 'code' || c.do === 'remove') mockServer.circle = { ...was, invite_code: 'NEW111' }
    if (c.do === 'remove')
      mockServer.people = mockServer.people.filter((p) => p.user_id !== c.userId)
    return mockServer.circle
  },
}))

const NAMES = ['Gabe', 'Ruth Miller', 'Caleb', 'Naomi', 'Ezra', 'Lydia', 'Boaz', 'Hannah']
const crowd = (n: number, owner = 0) =>
  NAMES.slice(0, n).map((name, i) => ({
    user_id: `u${i}`,
    role: i === owner ? 'owner' : 'member',
    name,
  }))
const start = (people: Server['people'], circle: object = {}) => {
  mockServer = {
    circle: { id: 'c1', name: 'Grace Group', invite_code: 'ABC123', open: true, ...circle },
    people,
  }
}
let client: QueryClient
async function show() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  await render(
    <QueryClientProvider client={client}>
      <CircleSettings />
    </QueryClientProvider>,
  )
  if (mockServer.circle) await screen.findByTestId('head-count')
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const heads = () => screen.queryAllByTestId('settings-member').length
/** Answers the question on the screen with its second button. */
const alert = jest.spyOn(Alert, 'alert')
const yes = () =>
  act(async () => (alert.mock.lastCall![2] as AlertButton[])[1].onPress!() as unknown as void)

beforeEach(() => {
  jest.clearAllMocks()
  alert.mockImplementation(() => {})
  mockFails = null
})

describe('Your circle', () => {
  it('a member sees who is in it and can invite, copy the code and leave, and nothing of the owner’s', async () => {
    start(crowd(4, 1))
    await show()
    expect(screen.getByText('Grace Group')).toBeTruthy()
    expect(screen.getByText('4 of 6')).toBeTruthy()
    for (const name of ['You', 'Ruth', 'Caleb', 'Naomi'])
      expect(screen.getByText(name)).toBeTruthy()
    expect(screen.getAllByText('owner')).toHaveLength(1)
    await fireEvent.press(button('Invite someone'))
    expect(mockShare).toHaveBeenCalledWith('Grace Group ABC123')
    await fireEvent.press(button('Copy code ABC123'))
    expect(mockCopy).toHaveBeenCalledWith('ABC123')
    expect(await screen.findByText('Copied')).toBeTruthy()
    expect(screen.queryByText('For the owner')).toBeNull()
    expect(screen.queryByText('Remove')).toBeNull()
  })

  it('leaving asks first, and then the ways into a circle are here', async () => {
    start(crowd(2))
    await show()
    await fireEvent.press(button('Leave circle'))
    expect(screen.getByText('Grace Group')).toBeTruthy()
    await yes()
    await fireEvent.press(await screen.findByRole('button', { name: 'I have an invite code' }))
    expect(mockNavigate).toHaveBeenLastCalledWith({
      pathname: '/circle',
      params: { start: 'join' },
    })
    await fireEvent.press(button('Start a new circle'))
    expect(mockNavigate).toHaveBeenLastCalledWith({
      pathname: '/circle',
      params: { start: 'create' },
    })
  })

  it('a leave that fails says so and changes nothing', async () => {
    start(crowd(2))
    await show()
    mockFails = 'offline'
    await fireEvent.press(button('Leave circle'))
    await yes()
    await waitFor(() => expect(alert).toHaveBeenLastCalledWith('Could not leave', 'offline'))
    expect(button('Leave circle')).toBeEnabled()
  })
})

describe('for the owner', () => {
  it('renames', async () => {
    start(crowd(3))
    await show()
    await fireEvent.press(button('Rename'))
    await fireEvent.changeText(screen.getByLabelText('Name of the circle'), 'Sunday Flock')
    await fireEvent.press(button('Save'))
    await waitFor(() => expect(screen.queryByTestId('name-sheet')).toBeNull())
    expect(mockSent).toHaveBeenCalledWith({ do: 'rename', name: 'Sunday Flock' })
    expect(screen.queryByText('Grace Group')).toBeNull()
  })

  it('makes a new code, after asking', async () => {
    start(crowd(3))
    await show()
    await fireEvent.press(button('New invite code'))
    expect(mockSent).not.toHaveBeenCalled()
    await yes()
    expect(await screen.findByText('Copy code NEW111')).toBeTruthy()
  })

  it('closes the circle, which takes the invite away, and opens it again', async () => {
    start(crowd(3))
    await show()
    const toggle = () => screen.getByLabelText('Let new people join')
    expect(toggle().props.value).toBe(true)
    await fireEvent(toggle(), 'valueChange', false)
    expect(await screen.findByText('This circle is not taking new people right now.')).toBeTruthy()
    expect(screen.queryByText('Invite someone')).toBeNull()
    await waitFor(() => expect(toggle().props.disabled).toBe(false))
    await fireEvent(toggle(), 'valueChange', true)
    expect(await screen.findByText('Invite someone')).toBeTruthy()
  })

  it('a change that fails says so, goes back, and can be tried again', async () => {
    start(crowd(3))
    await show()
    mockFails = 'offline'
    await fireEvent(screen.getByLabelText('Let new people join'), 'valueChange', false)
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not save', 'offline'))
    await waitFor(() =>
      expect(screen.getByLabelText('Let new people join').props).toMatchObject({
        value: true,
        disabled: false,
      }),
    )
    expect(screen.getByText('Invite someone')).toBeTruthy()
  })

  it('removing asks first, by name; a no keeps them', async () => {
    start(crowd(3))
    await show()
    expect(screen.queryByLabelText('Remove You')).toBeNull()
    await fireEvent.press(button('Remove Ruth'))
    expect(alert).toHaveBeenCalledWith(
      'Remove Ruth from the circle?',
      'They keep their sheep, farm and streak count.',
      expect.anything(),
    )
    expect(mockSent).not.toHaveBeenCalled()
    expect(heads()).toBe(3)
  })

  it.each([2, 3, 4, 5, 6])(
    'a circle of %i, one removed: one less, a new code, a free seat',
    async (n) => {
      start(crowd(n))
      await show()
      expect(heads()).toBe(n)
      expect(screen.getByText(`${n} of 6`)).toBeTruthy()
      expect(!!screen.queryByText('This circle is full: 6 is the most.')).toBe(n === 6)
      expect(!!screen.queryByText('Invite someone')).toBe(n < 6)
      await fireEvent.press(button('Remove Ruth'))
      await yes()
      await waitFor(() => expect(heads()).toBe(n - 1))
      expect(mockSent).toHaveBeenCalledWith({ do: 'remove', userId: 'u1' })
      expect(screen.getByText(`${n - 1} of 6`)).toBeTruthy()
      expect(await screen.findByText('Copy code NEW111')).toBeTruthy()
    },
  )

  it('alone in it: nobody to remove', async () => {
    start(crowd(1))
    await show()
    expect(screen.getByText('1 of 6')).toBeTruthy()
    expect(screen.queryByText('Remove')).toBeNull()
  })

  it('an old circle of eight says how many, not "8 of 6"', async () => {
    start(crowd(8))
    await show()
    expect(screen.getByText('8 people')).toBeTruthy()
    expect(screen.getByText('This circle is full: 6 is the most.')).toBeTruthy()
  })

  it('has none of it on a server without the functions', async () => {
    start(crowd(3), { open: undefined })
    await show()
    expect(screen.queryByText('For the owner')).toBeNull()
    expect(screen.queryByText('Remove')).toBeNull()
    expect(screen.getByText('Invite someone')).toBeTruthy()
  })
})
