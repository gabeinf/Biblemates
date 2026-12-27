import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render } from '@testing-library/react-native'
import { notificationRoute } from '../lib/notification-route'
import { useNotificationRouting } from './use-notification-routing'

const mockPush = jest.fn()
const mockRemove = jest.fn()
const mockRouter = { push: mockPush }
let onTap: (r: unknown) => void = () => {}
let mockLast: unknown = null

jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('expo-notifications', () => ({
  getLastNotificationResponse: () => mockLast,
  addNotificationResponseReceivedListener: (fn: (r: unknown) => void) => {
    onTap = fn
    return { remove: mockRemove }
  },
}))

const tap = (url: unknown) => ({ notification: { request: { content: { data: { url } } } } })

function Probe() {
  useNotificationRouting()
  return null
}

describe('notificationRoute', () => {
  it('passes allow-listed screens through', () => {
    expect(notificationRoute('/study')).toBe('/study')
    expect(notificationRoute('/circle')).toBe('/circle')
    expect(notificationRoute('/quests')).toBe('/quests')
  })

  it('sends a push for an old page to where that is now', () => {
    expect(notificationRoute('/seeds')).toBe('/pasture')
    expect(notificationRoute('/guided')).toBe('/session?id=read&of=study')
    expect(notificationRoute('toString')).toBe('/today')
  })

  it('falls back to /today for unknown, non-string or missing urls', () => {
    expect(notificationRoute('/admin')).toBe('/today')
    expect(notificationRoute('https://evil.example')).toBe('/today')
    expect(notificationRoute(42)).toBe('/today')
    expect(notificationRoute(undefined)).toBe('/today')
  })
})

describe('useNotificationRouting', () => {
  beforeEach(() => {
    mockPush.mockClear()
    mockRemove.mockClear()
    mockLast = null
  })

  it('cold start: opens the screen from the notification that launched the app', async () => {
    mockLast = tap('/study')
    await render(<Probe />)
    expect(mockPush).toHaveBeenCalledWith('/study')
  })

  it('does nothing on cold start without a launching notification', async () => {
    await render(<Probe />)
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('warm tap: opens the screen and falls back to /today for a bad url', async () => {
    await render(<Probe />)
    onTap(tap('/streak'))
    onTap(tap('/nope'))
    expect(mockPush).toHaveBeenNthCalledWith(1, '/streak')
    expect(mockPush).toHaveBeenNthCalledWith(2, '/today')
  })

  it('stops listening on unmount', async () => {
    const view = await render(<Probe />)
    await view.unmount()
    expect(mockRemove).toHaveBeenCalledTimes(1)
  })
})
