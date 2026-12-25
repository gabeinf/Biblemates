import { useEffect, useState } from 'react'
import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { AppState } from 'react-native'
import {
  adoptRemoteLook,
  getMyLook,
  isLookDirty,
  markLookSynced,
  setMyLook,
  useMyLook,
} from '../lib/look-store'
import { fetchLooks, fetchMyLook, saveMyLook } from '../services/sheep-look'
import type { SheepLook } from '../lib/sheepLook'

export { setMyLook, useMyLook }

/** Mounted once in the signed-in area: adopts the server's look on a fresh device and pushes local picks whenever they change. */
export function useLookSync(userId: string | null) {
  const look = useMyLook()
  useEffect(() => {
    if (!userId) return
    let live = true
    fetchMyLook(userId)
      .then((remote) => live && remote && adoptRemoteLook(remote))
      .catch((e) => console.warn('sheep look fetch', e))
    return () => void (live = false)
  }, [userId])
  useEffect(() => {
    if (!userId || !isLookDirty()) return
    const push = () => saveMyLook(userId, look).then(() => markLookSynced(look)).catch((e) => console.warn('sheep look save', e))
    push()
    const sub = AppState.addEventListener('change', (s) => s === 'active' && isLookDirty() && push())
    return () => sub.remove()
  }, [userId, look])
}

/** Also used to warm the Circle tab up (use-warm-tabs.ts). */
export const looksQuery = (userIds: string[]) =>
  queryOptions({
    queryKey: ['sheep-looks', [...userIds].sort()],
    queryFn: () => fetchLooks(userIds),
    staleTime: 5 * 60_000,
  })

const NONE: Record<string, SheepLook> = {}
/**
 * Other players' looks by user id (Circle). Undefined while they are not known yet. Missing ids are not in the map:
 * callers fall back to the default look, as they do for everyone when the looks cannot be loaded.
 */
export function useLooks(userIds: string[]): Record<string, SheepLook> | undefined {
  const q = useQuery({
    ...looksQuery(userIds),
    enabled: userIds.length > 0,
    placeholderData: keepPreviousData, // someone joined: the others keep their coats
  })
  // Once the first answer (or failure) is in, everyone stays on screen: a new try, or a new member, hides nobody.
  const [settled, setSettled] = useState(false)
  if (q.isFetched && !settled) setSettled(true)
  return q.data ?? (q.isFetching && !settled ? undefined : NONE)
}
