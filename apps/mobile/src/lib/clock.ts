/**
 * The time that quests, Today and the season go by. It is the phone's own, but in development the pasture's test panel can move it,
 * to walk through planned content before its day. From then until the app is loaded again nothing is kept on the device
 * (quest-store.ts) and nothing is sent (supabase.ts, analytics.ts).
 */
let moved: number | null = null

export const now = () => new Date(Date.now() + (moved ?? 0))
export const isPreview = () => moved !== null

/** Moves the time by `ms`. There is no way back but loading the app again: what was played meanwhile is still in memory. */
export const preview = (ms: number) => {
  if (__DEV__) moved = ms
}
