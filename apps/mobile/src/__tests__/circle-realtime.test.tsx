// Hook test: only a `milestone` activity row should trigger the celebration callback, and re-running the
// subscription (the callback changes, StrictMode, Fast Refresh) must not reuse a still-subscribed channel.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { useCircleChanges, useCircleRealtime } from '../hooks/queries'

jest.mock('../hooks/use-auth-context', () => ({ useAuthContext: () => ({ userId: 'u1' }) }))
jest.mock('../hooks/use-paywall', () => ({}))
jest.mock('../services/notifications', () => ({}))
let mockInsert: (payload: { new: { kind: string } }) => void = () => {}
const mockHandlers: Record<string, () => void> = {}

// Mirrors supabase-js: channel(topic) returns the existing channel for that topic, `.on()` after `subscribe()`
// throws, and removeChannel is async (the channel stays registered until it resolves).
type FakeChannel = { topic: string; subscribed: boolean; on: unknown; subscribe: () => FakeChannel }
const mockRegistry: FakeChannel[] = []
jest.mock('../lib/supabase', () => {
  const makeChannel = (topic: string): FakeChannel => {
    const channel: FakeChannel = {
      topic,
      subscribed: false,
      on: (_type: unknown, filter: { table: string }, cb: typeof mockInsert) => {
        if (channel.subscribed) {
          throw new Error(
            `cannot add \`postgres_changes\` callbacks for ${topic} after \`subscribe()\`.`,
          )
        }
        if (filter.table === 'activity') mockInsert = cb
        else mockHandlers[filter.table] = cb as () => void
        return channel
      },
      subscribe: () => {
        channel.subscribed = true
        return channel
      },
    }
    return channel
  }
  return {
    supabase: {
      channel: (topic: string) => {
        const found = mockRegistry.find((c) => c.topic === topic)
        if (found) return found
        const created = makeChannel(topic)
        mockRegistry.push(created)
        return created
      },
      removeChannel: (channel: FakeChannel) =>
        new Promise((resolve) =>
          setTimeout(() => {
            const i = mockRegistry.indexOf(channel)
            if (i >= 0) mockRegistry.splice(i, 1)
            resolve('ok')
          }, 0),
        ),
    },
  }
})

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
)

describe('useCircleRealtime', () => {
  beforeEach(() => {
    mockInsert = () => {}
    mockRegistry.length = 0
  })

  it('calls onMilestone for a milestone row only', async () => {
    const onMilestone = jest.fn()
    await renderHook(() => useCircleRealtime('c1', onMilestone), { wrapper })
    mockInsert({ new: { kind: 'completed_reading' } })
    expect(onMilestone).not.toHaveBeenCalled()
    mockInsert({ new: { kind: 'milestone' } })
    expect(onMilestone).toHaveBeenCalledTimes(1)
  })

  it('re-subscribes when the callback changes without reusing the old channel (regression)', async () => {
    const first = jest.fn()
    const second = jest.fn()
    const view = await renderHook(({ cb }: { cb: () => void }) => useCircleRealtime('c1', cb), {
      wrapper,
      initialProps: { cb: first },
    })
    // The old channel is still registered (async removeChannel) when the effect runs again.
    await expect(view.rerender({ cb: second })).resolves.not.toThrow()
    mockInsert({ new: { kind: 'milestone' } })
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()
  })

  it('refreshes tonight and the wall when a member posts', async () => {
    const client = new QueryClient()
    const invalidate = jest.spyOn(client, 'invalidateQueries')
    const w = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    await renderHook(() => useCircleRealtime('c1'), { wrapper: w })
    mockInsert({ new: { kind: 'prayer_request' } })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['circleWall'] })
  })

  it('refreshes tonight when a member lights the fire or prays', async () => {
    const client = new QueryClient()
    const invalidate = jest.spyOn(client, 'invalidateQueries')
    const w = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    await renderHook(() => useCircleRealtime('c1'), { wrapper: w })
    mockHandlers.circle_fire_lights()
    mockHandlers.encouragements()
    expect(invalidate).toHaveBeenCalledTimes(5)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['streak'] }) // somebody studied
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['circleTonight'] })
  })
})

describe('useCircleChanges', () => {
  beforeEach(() => {
    mockRegistry.length = 0
  })
  const listen = async (circle: string | undefined, on: boolean) => {
    const client = new QueryClient()
    const invalidate = jest.spyOn(client, 'invalidateQueries')
    await renderHook(() => useCircleChanges(circle, on), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })
    return () => invalidate.mock.calls.map(([f]) => String(f?.queryKey?.[0]))
  }

  it('asks again who is in the circle when its row changes, and for my news when there is some', async () => {
    const asked = await listen('c1', true)
    mockHandlers.circles()
    expect(asked()).toEqual(['circle', 'members', 'circleTonight', 'circleWall', 'streak', 'activity', 'circleStudy'])
    mockHandlers.circle_news()
    expect(asked()).toContain('circleNews')
  })

  it.each([
    ['without a circle', undefined, true],
    ['on a server without the tables', 'c1', false],
  ] as const)('does not listen %s', async (_n, circle, on) => {
    await listen(circle, on)
    expect(mockRegistry).toHaveLength(0)
  })
})
