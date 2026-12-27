// The webhook's reading of RevenueCat's events (supabase/functions/revenuecat). What the database makes of them: subscriptions.test.sql.
import { describe, expect, it } from '@jest/globals'
import { callFor } from '../../../../supabase/functions/revenuecat/event'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const AT = Date.parse('2027-01-10T12:00:00Z')
const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString()
const event = (type: string, over = {}) => ({
  id: 'e1',
  type,
  app_user_id: A,
  entitlement_ids: ['pro'],
  store: 'APP_STORE',
  environment: 'PRODUCTION',
  event_timestamp_ms: AT,
  expiration_at_ms: AT + DAY,
  ...over,
})
const args = (type: string, over = {}) => callFor(event(type, over))?.args

describe('callFor', () => {
  it('writes a purchase down, and says when it is a test', () => {
    expect(callFor(event('INITIAL_PURCHASE'))).toEqual({
      fn: 'apply_revenuecat_event',
      args: {
        p_event_id: 'e1',
        p_user_id: A,
        p_entitlements: ['pro'],
        p_expires_at: iso(AT + DAY),
        p_event_at: iso(AT),
        p_sandbox: false,
      },
    })
    expect(args('RENEWAL', { environment: 'SANDBOX' })).toMatchObject({ p_sandbox: true })
    expect(args('RENEWAL', { entitlement_ids: null })).toMatchObject({ p_entitlements: ['pro'] })
  })

  it('a gift has a row of its own, and may have no end', () => {
    const gift = { store: 'PROMOTIONAL', expiration_at_ms: null }
    expect(args('NON_RENEWING_PURCHASE', gift)).toMatchObject({
      p_entitlements: ['pro:gift'],
      p_expires_at: null,
    })
    // taken back without an end: it ends now, not never
    expect(args('CANCELLATION', gift)).toMatchObject({
      p_entitlements: ['pro:gift'],
      p_expires_at: iso(AT),
    })
  })

  it('a failed payment lasts until Apple’s grace period is over', () => {
    const grace = { grace_period_expiration_at_ms: AT + 16 * DAY }
    expect(args('BILLING_ISSUE', grace)).toMatchObject({ p_expires_at: iso(AT + 16 * DAY) })
    expect(args('BILLING_ISSUE')).toMatchObject({ p_expires_at: iso(AT + DAY) })
  })

  it('moves a subscription between players, whatever anonymous names come along', () => {
    const move = { transferred_from: ['$RCAnonymousID:1', B], transferred_to: ['$RCAnonymousID:2', A] }
    expect(callFor(event('TRANSFER', move))).toEqual({
      fn: 'transfer_subscriptions',
      args: { p_event_id: 'e1', p_from: [B], p_to: A, p_event_at: iso(AT) },
    })
    expect(callFor(event('TRANSFER', { transferred_to: ['$RCAnonymousID:2'] }))).toBeNull()
    expect(callFor(event('TRANSFER'))).toBeNull()
  })

  it('leaves alone what is not for us', () => {
    expect(callFor(event('TEST'))).toBeNull()
    expect(callFor(event('RENEWAL', { app_user_id: '$RCAnonymousID:1' }))).toBeNull()
  })
})
