import { afterEach, describe, expect, it, jest } from '@jest/globals'

const mockInit = jest.fn()
const mockBreadcrumb = jest.fn()
const mockPlacement = jest.fn()
jest.mock('@sentry/react-native', () => ({
  init: (o: unknown) => mockInit(o),
  addBreadcrumb: (b: unknown) => mockBreadcrumb(b),
}))

import { initAnalytics, setFunnelSink, track } from './analytics'

afterEach(() => {
  jest.clearAllMocks()
  delete process.env.EXPO_PUBLIC_SENTRY_DSN
})

describe('initAnalytics', () => {
  it('does nothing without a DSN', () => {
    initAnalytics()
    expect(mockInit).not.toHaveBeenCalled()
  })

  it('starts Sentry when a DSN is set', () => {
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://key@example.ingest.sentry.io/1'
    initAnalytics()
    expect(mockInit).toHaveBeenCalledWith({ dsn: 'https://key@example.ingest.sentry.io/1' })
  })
})

describe('track', () => {
  it('records a breadcrumb and passes the event to the sink', () => {
    setFunnelSink(mockPlacement)
    track('paywall_shown', { placement: 'chat_limit' })
    expect(mockBreadcrumb).toHaveBeenCalledWith({
      category: 'funnel',
      message: 'paywall_shown',
      data: { placement: 'chat_limit' },
    })
    expect(mockPlacement).toHaveBeenCalledWith('paywall_shown', { placement: 'chat_limit' })
  })

  it('works with no sink, as on web', () => {
    setFunnelSink(null)
    expect(() => track('day_7_completed')).not.toThrow()
    expect(mockBreadcrumb).toHaveBeenCalledTimes(1)
  })
})
