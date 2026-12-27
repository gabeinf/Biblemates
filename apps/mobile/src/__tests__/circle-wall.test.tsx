// The prayer wall and praise board on the real Circle tab and hooks; only the server is faked.
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'
import Circle from '../app/(main)/(tabs)/circle'
import { withAnswered, withReacted, type WallPost } from '../lib/circle-wall'

type Answer = { data: unknown; error: { code: string; message: string } | null }
let mockWall: WallPost[] | null = []
let mockRefuse: string | null = null
let mockFocused = true
const mockPush = jest.fn()
const mockNavigate = jest.fn()
let mockLit = true
let mockSize = 2
const mockCalls: [string, Record<string, unknown>][] = []
const mockOk = (data: unknown): Answer => ({ data, error: null })

jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (fn: string, args: Record<string, unknown> = {}): Promise<Answer> => {
      mockCalls.push([fn, args])
      if (fn === 'circle_tonight')
        return mockOk({
          circleId: 'c1',
          memberCount: 2,
          streak: 1,
          members: [
            { userId: 'u1', displayName: 'Ruth', lit: mockLit, litAt: null, nudged: false },
            { userId: 'u2', displayName: 'Boaz', lit: false, litAt: null, nudged: false },
          ].slice(0, mockSize),
          prayer: null,
          praise: { id: 'old', body: 'Old card praise', userId: 'u2', authorName: 'Boaz' },
        })
      if (fn === 'circle_wall')
        return mockWall
          ? mockOk(mockWall)
          : { data: null, error: { code: 'PGRST202', message: 'missing' } }
      if (mockRefuse) return { data: null, error: { code: 'P0001', message: mockRefuse } }
      return mockOk({ inserted: true })
    },
  },
}))
jest.mock('expo-router', () => ({
  useIsFocused: () => mockFocused,
  useNavigation: () => ({ getParent: () => ({ setOptions: () => undefined }) }),
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
}))
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }))
jest.mock('../components/TabError', () => ({ TabErrorBoundary: () => null }))
jest.mock('../components/OfflineNotice', () => ({ OfflineNotice: () => null }))
jest.mock('../components/circle/NoCircle', () => ({ NoCircle: () => null }))
jest.mock('../hooks/use-auth-context', () => ({ useUserId: () => 'u1' }))
jest.mock('../hooks/use-my-look', () => ({
  useLooks: () => ({}),
  useMyLook: () =>
    jest.requireActual<typeof import('../lib/sheepLook')>('../lib/sheepLook').DEFAULT_LOOK,
}))
jest.mock('../hooks/queries', () => ({
  useAppConfig: () => undefined,
  useCircleStudy: () => ({ data: undefined }),
  useMembers: () => ({ data: undefined }),
  useMyCircle: () => ({ data: { id: 'c1' } }),
  useCircleFeed: () => ({ data: null, refetch: async () => undefined }), // a server without the news
  useSharedStreak: () => ({ data: mockShared }),
}))
let mockShared: unknown = null // a server without the shared streak

const post = (over: Partial<WallPost>): WallPost => ({
  id: 'p1',
  board: 'prayer',
  body: 'For the harvest.',
  userId: 'u2',
  authorName: 'Boaz',
  count: 0,
  userIds: [],
  done: false,
  ...over,
})
const mine = post({ id: 'p2', body: 'My exam.', userId: 'u1', authorName: 'Ruth' })

const calls = (fn: string) => mockCalls.filter(([f]) => f === fn).map(([, a]) => a)
const alert = jest.spyOn(Alert, 'alert')
/** Presses the named button of the last alert. */
const answer = (text: string) =>
  act(async () => {
    const buttons = alert.mock.calls.at(-1)?.[2] as AlertButton[]
    buttons.find((b) => b.text === text)?.onPress?.()
  })

async function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const view = await render(<Circle />, { wrapper })
  await waitFor(() => expect(screen.getByTestId('fire-card')).toBeTruthy())
  return view
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const type = (text: string) => fireEvent.changeText(screen.getByTestId('post-input'), text)

beforeEach(() => {
  mockWall = []
  mockRefuse = null
  mockFocused = true
  mockCalls.length = 0
  mockShared = null
  mockPush.mockClear()
  mockNavigate.mockClear()
  alert.mockClear()
})

describe('the fire', () => {
  const asleep = async (shared: unknown) => {
    mockLit = false
    mockShared = shared
    await open()
    mockLit = true
  }

  it('lights by studying: a tap on yourself says how, and asks the server for nothing', async () => {
    await asleep({ n: 12, repair: null })
    await press('You, asleep. Finish one study to light your fire')
    expect(screen.getByTestId('toast')).toHaveTextContent('Finish one study to light your fire')
    expect(calls('light_circle_fire')).toEqual([])
    expect(screen.queryByTestId('repair-card')).toBeNull()
  })

  it('lights by a tap on a server without the shared streak', async () => {
    await asleep(null)
    await press('You, asleep. Light the fire')
    await waitFor(() => expect(calls('light_circle_fire')).toHaveLength(1))
  })

  it('opens the streak by the day count and by the flame', async () => {
    await open()
    await waitFor(() => expect(screen.getByTestId('chip')).toBeTruthy())
    await press('Day 1 together')
    await press('Streak')
    expect(mockNavigate.mock.calls).toEqual([['/streak'], ['/streak']])
  })

  it('offers the repair for as long as there is one, once per tap', async () => {
    mockShared = { n: 12, repair: { day: '2026-12-24', newest: '2026-12-24', count: 1, you: true } }
    await open()
    expect(screen.getByText('Your 12 day streak needs a repair.')).toBeTruthy()
    await press('Repair the streak')
    await press('Repair the streak')
    expect(mockPush.mock.calls).toEqual([['/together']])
  })
})

describe('the boards', () => {
  it('keeps the old cards and offers no "+" before the migration is applied', async () => {
    mockWall = null
    await open()
    await waitFor(() => expect(screen.getByText('Old card praise')).toBeTruthy())
    expect(screen.queryByTestId('add-prayer')).toBeNull()
  })

  it('are both there when empty, and invite', async () => {
    await open()
    await waitFor(() => expect(screen.getByTestId('wall-prayer')).toBeTruthy())
    expect(screen.getByText('Nothing here yet. What can your circle pray for?')).toBeTruthy()
    expect(screen.getByText('Nothing here yet. What has God done?')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add a prayer request' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Share a praise' })).toBeTruthy()
  })

  it('speak to one person when nobody else is there', async () => {
    mockSize = 1
    await open()
    await waitFor(() => expect(screen.getByTestId('wall-prayer')).toBeTruthy())
    expect(screen.getByText('Nothing here yet. What would you like to pray for?')).toBeTruthy()
    await press('Add a prayer request')
    expect(screen.getByRole('button', { name: 'Put it on the wall' })).toBeTruthy()
    expect(screen.queryByText(/your circle|everyone|together/i)).toBeNull()
    expect(screen.getByRole('button', { name: 'Invite a friend' })).toBeTruthy()
    mockSize = 2
  })

  it('show every post, offering Report on another’s and Delete and Answered on yours', async () => {
    mockWall = [mine, post({}), post({ id: 'p3', board: 'praise', body: 'Got the job!' })]
    await open()
    await waitFor(() => expect(screen.getByText('For the harvest.')).toBeTruthy())
    expect(screen.getByText('My exam.')).toBeTruthy()
    expect(screen.getByText('Got the job!')).toBeTruthy()
    expect(screen.getByText('You · 0 prayed')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Delete your post' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Report Boaz’s post' })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'I prayed for You' })).toBeNull()

    await press('I prayed for Boaz')
    await waitFor(() => expect(calls('pray_for_request')).toEqual([{ p_request: 'p1' }]))
    await press('Cheer Boaz')
    await waitFor(() => expect(calls('cheer_praise')).toEqual([{ p_request: 'p3' }]))
  })

  it('confirm before answering nothing, deleting or reporting; a refusal puts the post back', async () => {
    mockWall = [mine, post({})]
    await open()
    await waitFor(() => expect(screen.getByText('My exam.')).toBeTruthy())
    await press('Mark your request answered')
    await waitFor(() => expect(calls('answer_circle_post')).toEqual([{ p_post: 'p2' }]))

    await press('Report Boaz’s post')
    expect(calls('report_circle_post')).toEqual([])
    await answer('Report')
    await waitFor(() => expect(calls('report_circle_post')).toEqual([{ p_post: 'p1' }]))

    mockRefuse = 'nope'
    await press('Delete your post')
    await answer('Delete')
    await waitFor(() =>
      expect(screen.getByText('That didn’t go through. Try again')).toBeTruthy(),
    )
    expect(screen.getByText('My exam.')).toBeTruthy()
  })
})

describe('the post sheet', () => {
  const ready = async () => {
    const view = await open()
    await waitFor(() => expect(screen.getByTestId('add-prayer')).toBeTruthy())
    return view
  }

  it('opens once, counts from 240 and shows your post at once', async () => {
    await ready()
    await press('Add a prayer request')
    await press('Add a prayer request')
    expect(screen.getAllByTestId('post-sheet')).toHaveLength(1)
    await type('a'.repeat(239))
    expect(screen.getByTestId('post-count')).toHaveTextContent('')
    await type('a'.repeat(240))
    expect(screen.getByTestId('post-count')).toHaveTextContent('240/280')
    await type('  Heal my knee  ')
    await press('Share with your circle')
    expect(screen.queryByTestId('post-sheet')).toBeNull()
    await waitFor(() =>
      expect(calls('post_circle_prayer')).toEqual([
        expect.objectContaining({ p_kind: 'prayer', p_body: 'Heal my knee' }),
      ]),
    )
  })

  it('brings the words back after a failure, and the retry is the same post', async () => {
    mockRefuse = 'offline'
    await ready()
    await press('Share a praise')
    await type('He answered')
    await press('Share with your circle')
    await waitFor(() => expect(screen.getByText('Couldn’t share it. Try again')).toBeTruthy())
    expect(screen.getByTestId('post-input').props.value).toBe('He answered')
    mockRefuse = null
    await press('Share with your circle')
    await waitFor(() => expect(calls('post_circle_prayer')).toHaveLength(2))
    const [first, second] = calls('post_circle_prayer')
    expect(second.p_id).toBe(first.p_id)
  })

  it('offline it fails at once, keeping the words and freeing "+"', async () => {
    mockRefuse = 'Network request failed'
    await ready()
    onlineManager.setOnline(false)
    await press('Add a prayer request')
    await type('No signal')
    await press('Share with your circle')
    await waitFor(() => expect(screen.getByTestId('post-input').props.value).toBe('No signal'))
    expect(screen.getByTestId('add-prayer').props.accessibilityState).toEqual({ disabled: false })
    onlineManager.setOnline(true)
  })

  it('closes at once when empty: Close, Android back or a swipe down', async () => {
    await ready()
    const closers = [
      () => press('Close'),
      () => fireEvent(screen.getByTestId('post-modal'), 'requestClose'),
      async () => {
        const handle = screen.getByTestId('post-handle')
        await fireEvent(handle, 'touchStart', { nativeEvent: { pageY: 100 } })
        await fireEvent(handle, 'touchEnd', { nativeEvent: { pageY: 180 } })
      },
    ]
    for (const close of closers) {
      await press('Add a prayer request')
      await close()
      expect(screen.queryByTestId('post-sheet')).toBeNull()
    }
    expect(alert).not.toHaveBeenCalled()
  })

  it('asks before throwing words away', async () => {
    await ready()
    await press('Add a prayer request')
    await type('Half a thought')
    await press('Close')
    expect(screen.getByTestId('post-sheet')).toBeTruthy()
    await answer('Throw away')
    expect(screen.queryByTestId('post-sheet')).toBeNull()
  })

  it('never stays over another screen', async () => {
    const view = await ready()
    await press('Add a prayer request')
    mockFocused = false
    await view.rerender(<Circle />)
    expect(screen.queryByTestId('post-sheet')).toBeNull()
  })
})

describe('wall updates', () => {
  it('an answered request moves to the top of the praise board, uncheered', () => {
    const wall = [post({ id: 'a', board: 'praise' }), post({ id: 'b', count: 3, done: true })]
    expect(withAnswered(wall, 'b')[0]).toMatchObject({ id: 'b', board: 'praise', count: 0 })
  })
  it('praying twice counts once', () => {
    const once = withReacted([post({})], 'p1', 'u1')
    expect(withReacted(once, 'p1', 'u1')).toEqual(once)
    expect(once[0]).toMatchObject({ count: 1, done: true })
  })
})
