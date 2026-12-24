/**
 * Crash reporting (Sentry) and funnel events (Superwall). Both are off until configured:
 * without EXPO_PUBLIC_SENTRY_DSN nothing is initialised, so CI and screenshots are unaffected.
 */
import * as Sentry from '@sentry/react-native'

/** onboarding -> first lesson -> paywall -> day 7. */
export type FunnelEvent =
  | 'onboarding_completed'
  | 'first_lesson_completed'
  | 'paywall_shown'
  | 'day_7_completed'
  | 'session_started'
  | 'step_completed'
  | 'session_left'
  | 'session_completed'
  | 'trial_started'
  | 'trial_fail_open'
  | 'invites_sent'
  | 'pasture_guide_step'
  | 'pasture_chapter'

type Sink = (event: FunnelEvent, props?: Record<string, string | number>) => void
let sink: Sink | null = null
/** Where funnel events go besides Sentry; set by SuperwallRoot, so native only. */
export const setFunnelSink = (s: Sink | null) => {
  sink = s
}

export function initAnalytics() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN
  if (dsn) Sentry.init({ dsn })
}

export function track(event: FunnelEvent, props?: Record<string, string | number>) {
  Sentry.addBreadcrumb({ category: 'funnel', message: event, data: props })
  sink?.(event, props)
}
