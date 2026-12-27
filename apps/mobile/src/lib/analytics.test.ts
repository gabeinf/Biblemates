import { afterEach, describe, expect, it, jest } from '@jest/globals'

const mockInit = jest.fn()
const mockBreadcrumb = jest.fn()
const mockPlacement = jest.fn()
jest.mock('@sentry/react-native', () => ({
  init: (o: unknown) => mockInit(o),
  addBreadcrumb: (b: unknown) => mockBreadcrumb(b),
}))

import { initAnalytics, setFunnelSink, track, withoutPerson } from './analytics'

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
    expect(mockInit).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: 'https://key@example.ingest.sentry.io/1',
        sendDefaultPii: false,
        enableNetworkBreadcrumbs: false,
        beforeSend: withoutPerson,
      }),
    )
  })

  it('keeps only its own funnel breadcrumbs: no requests, console or touches', () => {
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://key@example.ingest.sentry.io/1'
    initAnalytics()
    const { beforeBreadcrumb: keep } = mockInit.mock.calls[0][0] as {
      beforeBreadcrumb: (b: { category: string }) => unknown
    }
    expect(keep({ category: 'funnel' })).toEqual({ category: 'funnel' })
    for (const category of ['fetch', 'console', 'touch', 'navigation'])
      expect(keep({ category })).toBeNull()
  })

  it('sends a crash without the person: no user, email, device name, quoted words or extras', () => {
    const sent = withoutPerson({
      type: undefined,
      release: 'com.gabeinf.Biblemates@1.0.0+42',
      dist: '42',
      user: { id: 'u1', email: 'ruth@example.com' },
      request: { url: 'https://x/rest?body=secret' },
      extra: { note: 'secret' },
      breadcrumbs: [
        { category: 'funnel', message: 'paywall_shown' },
        { category: 'http', data: { url: 'secret' } },
      ],
      contexts: { device: { name: 'Ruth’s iPhone', model: 'iPhone16,1' } },
      exception: {
        values: [
          {
            type: 'Error',
            value: 'bad value "please pray\nfor secret" of ruth@example.com\nsecret',
          },
        ],
      },
    })
    expect(JSON.stringify(sent)).not.toMatch(/ruth|secret/i)
    expect(sent).toMatchObject({
      release: 'com.gabeinf.Biblemates@1.0.0+42',
      dist: '42',
      breadcrumbs: [{ category: 'funnel', message: 'paywall_shown' }],
      contexts: { device: { model: 'iPhone16,1' } },
      exception: { values: [{ type: 'Error', value: 'bad value […] of [email]' }] },
    })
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
