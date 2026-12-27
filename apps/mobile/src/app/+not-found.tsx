import { Redirect, usePathname } from 'expo-router'

/** Pages that are gone, and where what they held is now. */
const MOVED = { '/season-event': '/quests?tab=season', '/seeds': '/pasture' } as const

/** Any URL no route matches (e.g. a stale `/onboarding/<x>`) goes home instead of a dead end; an old page to its new place. */
export default function NotFound() {
  return <Redirect href={MOVED[usePathname() as keyof typeof MOVED] ?? '/'} />
}
