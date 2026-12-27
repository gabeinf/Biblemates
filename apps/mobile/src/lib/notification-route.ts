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
  '/profile',
  '/circle',
  '/quests',
] as const

export type NotificationRoute = (typeof ALLOWED)[number]

export function notificationRoute(url: unknown): NotificationRoute {
  if (url === '/seeds') return '/pasture' // the page of gifts is gone: they are in the bag there
  return typeof url === 'string' && (ALLOWED as readonly string[]).includes(url)
    ? (url as NotificationRoute)
    : '/today'
}
