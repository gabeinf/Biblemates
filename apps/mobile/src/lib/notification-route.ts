/** Screens a push notification may open. Anything else falls back to Today. */
const ALLOWED = [
  '/today',
  '/study',
  '/home',
  '/pasture',
  '/guided',
  '/bible',
  '/chat',
  '/streak',
  '/seeds',
  '/profile',
  '/circle',
  '/quests',
] as const

export type NotificationRoute = (typeof ALLOWED)[number]

export function notificationRoute(url: unknown): NotificationRoute {
  return typeof url === 'string' && (ALLOWED as readonly string[]).includes(url)
    ? (url as NotificationRoute)
    : '/today'
}
