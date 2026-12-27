/** Screens that are gone, and where what they held is now. For old links (+not-found) and old pushes (notification-route). */
export const MOVED = {
  '/season-event': '/quests?tab=season',
  '/seeds': '/pasture',
  '/guided': '/session?id=read&of=study',
  '/prayer': '/circle',
  '/bible': '/reader',
  '/reflect': '/notes?tab=reflections',
  '/verse-reflections': '/notes?tab=reflections',
} as const

export type Moved = keyof typeof MOVED
export const isMoved = (path: unknown): path is Moved =>
  typeof path === 'string' && Object.hasOwn(MOVED, path)
