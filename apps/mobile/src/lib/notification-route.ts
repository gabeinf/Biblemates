import { isMoved, MOVED, type Moved } from './moved-routes'

/** Screens a push notification may open. Anything else falls back to Today. */
const ALLOWED = [
  '/today',
  '/study',
  '/home',
  '/pasture',
  '/chat',
  '/streak',
  '/profile',
  '/circle',
  '/quests',
] as const

export type NotificationRoute = (typeof ALLOWED)[number] | (typeof MOVED)[Moved]

export function notificationRoute(url: unknown): NotificationRoute {
  if (isMoved(url)) return MOVED[url]
  return typeof url === 'string' && (ALLOWED as readonly string[]).includes(url)
    ? (url as NotificationRoute)
    : '/today'
}
