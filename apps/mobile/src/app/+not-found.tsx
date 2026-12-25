import { Redirect, usePathname } from 'expo-router'

/** Any URL no route matches (e.g. a stale `/onboarding/<x>`) goes home instead of a dead end; the old season page to its tab. */
export default function NotFound() {
  return <Redirect href={usePathname() === '/season-event' ? '/quests?tab=season' : '/'} />
}
