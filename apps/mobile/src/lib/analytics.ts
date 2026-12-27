/**
 * Crash reporting (Sentry) and funnel events (Superwall). Both are off until configured:
 * without EXPO_PUBLIC_SENTRY_DSN nothing is initialised, so CI and screenshots are unaffected.
 */
import * as Sentry from '@sentry/react-native'
import { isPreview } from './clock'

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
  if (dsn)
    Sentry.init({
      dsn, // the SDK adds the release and the build from the native app by itself
      sendDefaultPii: false,
      // Only our own funnel events: requests carry ids and what was searched for, the console and touches carry words on the screen.
      beforeBreadcrumb: (b) => (b.category === 'funnel' ? b : null),
      enableNetworkBreadcrumbs: false,
      beforeSend: withoutPerson,
    })
}

/** An error's own text may quote what was being saved, so only its first line goes, without quoted parts and addresses. */
const plain = (text: string) =>
  text
    .replace(/[^\s@]+@[^\s@]+/g, '[email]')
    .replace(/"[^"]*"|“[^”]*”|'[^']*'/g, '[…]')
    .split('\n')[0]
    .slice(0, 200)

/** A report without who it is about or what they wrote: where it broke, the app and the phone's model stay. */
export function withoutPerson(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  const { user, request, extra, server_name, message, ...rest } = event
  const { name, ...device } = rest.contexts?.device ?? {} // "Ruth's iPhone"
  return {
    ...rest,
    breadcrumbs: rest.breadcrumbs?.filter((b) => b.category === 'funnel'), // the native side adds its own
    ...(message && { message: plain(message) }),
    ...(rest.contexts && { contexts: { ...rest.contexts, device } }),
    ...(rest.exception && {
      exception: {
        values: rest.exception.values?.map((e) => ({ ...e, value: e.value && plain(e.value) })),
      },
    }),
  }
}

export function track(event: FunnelEvent, props?: Record<string, string | number>) {
  if (isPreview()) return
  Sentry.addBreadcrumb({ category: 'funnel', message: event, data: props })
  sink?.(event, props)
}
