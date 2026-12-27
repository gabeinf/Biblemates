import { Redirect, useGlobalSearchParams, usePathname } from 'expo-router'
import { isMoved, MOVED } from '../lib/moved-routes'

/** Any URL no route matches (e.g. a stale `/onboarding/<x>`) goes home instead of a dead end; an old page to its new place. */
export default function NotFound() {
  const path = usePathname()
  const { book, chapter, verse } = useGlobalSearchParams<Record<string, string>>()
  if (path === '/bible' && book)
    return <Redirect href={{ pathname: MOVED[path], params: { book, chapter, verse } }} />
  return <Redirect href={isMoved(path) ? MOVED[path] : '/'} />
}
