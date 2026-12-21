import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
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

/** Other players' looks by user id (Circle). Missing ids are not in the map: callers fall back to the default look. */
export const useLooks = (userIds: string[]) =>
  useQuery({
    queryKey: ['sheep-looks', [...userIds].sort()],
    queryFn: () => fetchLooks(userIds),
    enabled: userIds.length > 0,
    staleTime: 5 * 60_000,
  }).data as Record<string, SheepLook> | undefined
