// "Today in your circle" on the real hooks; only the server is faked.
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'
import { CircleToday } from '../components/circle/Today'
import type { Feed, FeedItem } from '../lib/circle-feed'
import { dayKey } from '../lib/quests'

let mockFeed: (Feed & { mine?: FeedItem[] }) | null = null
let mockRefuse = false
const mockCalls: string[] = []
jest.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (fn: string, args?: { p_note?: string }) => {
      mockCalls.push(fn)
      if (fn === 'circle_feed')
        return mockFeed
          ? { data: mockFeed, error: null }
          : { data: null, error: { code: 'PGRST202', message: 'missing' } }
      if (mockRefuse) return { data: null, error: { code: 'P0001', message: 'not allowed' } }
      mockFeed = { ...mockFeed!, items: mockFeed!.items.filter((i) => i.noteId !== args?.p_note) }
      return { data: {}, error: null }
    },
  },
}))
jest.mock('../services/notifications', () => ({}))
jest.mock('../hooks/use-auth-context', () => ({
  useAuthContext: () => ({ userId: 'u1' }),
  useUserId: () => 'u1',
}))
jest.mock('../services/circles', () => ({
  ...jest.requireActual<typeof import('../services/circles')>('../services/circles'),
  getMyCircle: async () => ({ id: 'c1' }),
}))
jest.mock('../hooks/use-my-look', () => ({
  useLooks: () => ({}),
  useMyLook: () =>
    jest.requireActual<typeof import('../lib/sheepLook')>('../lib/sheepLook').DEFAULT_LOOK,
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))

const item = (over: Partial<FeedItem>): FeedItem => ({
  kind: 'studied',
  userId: 'u2',
  name: 'Boaz Ben',
  at: new Date().toISOString(),
  ...over,
})
const note = item({
  kind: 'note',
  noteId: 'n1',
  book: 'PSA',
  chapter: 23,
  verses: [1],
  body: 'He keeps me.',
})
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
const studied = (over: Partial<FeedItem> = {}) =>
  item({ at: undefined, day: dayKey(new Date()), ...over })

async function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  await render(<CircleToday youId="u1" focused />, { wrapper })
}
const alert = jest.spyOn(Alert, 'alert')

beforeEach(() => {
  mockFeed = { alone: false, items: [] }
  mockRefuse = false
  mockCalls.length = 0
  alert.mockClear()
})

describe('Today in your circle', () => {
  it.each([
    ['alone', { alone: true, items: [item({})] }],
    ['on a server without it', null],
    ['with nothing to tell', { alone: false, items: [] }],
  ])('is not there %s', async (_why, feed) => {
    mockFeed = feed
    await open()
    await waitFor(() => expect(mockCalls).toContain('circle_feed'))
    await act(async () => undefined)
    expect(screen.queryByTestId('circle-today')).toBeNull()
  })

  it('shows five lines of today, one per person and kind, and the rest behind "See all"', async () => {
    mockFeed = {
      alone: false,
      items: [
        studied(),
        studied(),
        studied({ kind: 'lit', n: 13 }),
        item({ kind: 'repaired' }),
        item({ kind: 'plan' }),
        item({ kind: 'joined' }),
        item({ kind: 'prayer', userId: 'u1' }),
        item({ kind: 'praise', at: daysAgo(3) }),
      ],
    }
    await open()
    await screen.findByTestId('circle-today')
    expect(screen.getAllByTestId(/^today-(?!all)/)).toHaveLength(5)
    expect(screen.getByText('Boaz lit the last flame. Day 13, together')).toBeTruthy()
    expect(screen.queryByText('Boaz posted a praise')).toBeNull()
    await fireEvent.press(screen.getByText('See all'))
    expect(screen.getByText('Boaz posted a praise')).toBeTruthy()
    expect(screen.getByText('Boaz finished today’s study')).toBeTruthy()
    expect(screen.getByText('You posted a prayer')).toBeTruthy()
    expect(screen.getAllByTestId(/^today-(?!all)/)).toHaveLength(7)
  })

  it('tells me who prayed for me, with what they asked for, and who nudged me', async () => {
    mockFeed = {
      alone: false,
      items: [],
      mine: [
        item({ kind: 'prayed', tag: 'healing' }),
        item({ kind: 'prayed', userId: 'u3', name: 'Caleb' }),
        item({ kind: 'nudged' }),
      ],
    }
    await open()
    expect(await screen.findByText('Boaz prayed for you: Healing')).toBeTruthy()
    expect(screen.getByText('Caleb prayed for you')).toBeTruthy()
    expect(screen.getByText('Boaz nudged you')).toBeTruthy()
  })

  it('shows a shared note with its verse; its writer deletes it with one tap', async () => {
    mockFeed = { alone: false, items: [{ ...note, userId: 'u1' }] }
    await open()
    await screen.findByText('He keeps me.')
    expect(screen.getByText('The LORD is my shepherd; I shall not want.')).toBeTruthy()
    await fireEvent.press(screen.getByLabelText('Delete your shared note'))
    await waitFor(() => expect(screen.queryByText('He keeps me.')).toBeNull())
    expect(mockCalls).toContain('delete_circle_note')
  })

  it('reports another’s after asking, and puts it back when the server does not take it', async () => {
    mockFeed = { alone: false, items: [note] }
    mockRefuse = true
    await open()
    await fireEvent.press(await screen.findByLabelText('Report this note'))
    const buttons = alert.mock.calls.at(-1)?.[2] as AlertButton[]
    await act(async () => buttons.find((b) => b.text === 'Report')?.onPress?.())
    await waitFor(() => expect(alert).toHaveBeenLastCalledWith('Not saved', expect.any(String)))
    expect(screen.getByText('He keeps me.')).toBeTruthy()
  })
})
