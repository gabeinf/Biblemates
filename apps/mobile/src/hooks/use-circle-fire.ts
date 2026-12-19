import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { withCheered, withLit, withPrayed, type CircleTonight } from '../lib/circle-fire'
import { getBoundQuestUser } from '../lib/quest-store'
import { questEvents } from '../lib/quest-events'
import { dayKey, msUntilMidnight } from '../lib/quests'
import {
  bleatCircleMember,
  cheerPraise,
  getCircleTonight,
  isPermanentCircleError,
  lightCircleFire,
  prayForRequest,
} from '../services/circle-fire'
import { useUserId } from './use-auth-context'

export const circleKey = (userId: string, day: string) => ['circleTonight', userId, day] as const

/** The user's local day (YYYY-MM-DD). It moves at local midnight and when the app returns to the foreground. */
export function useLocalDay(): string {
  const [day, setDay] = useState(() => dayKey(new Date()))
  useEffect(() => {
    const refresh = () => setDay(dayKey(new Date()))
    const t = setTimeout(refresh, msUntilMidnight(new Date()) + 1000)
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh())
    return () => {
      clearTimeout(t)
      sub.remove()
    }
  }, [day])
  return day
}

/** Tonight's fire, members, the wall and the cheer card, in one server read. */
export function useCircleTonight(day: string) {
  const userId = useUserId()
  // staleTime 0: the fire is live, so coming back to the app (or the tab) always shows tonight as it is now.
  return useQuery({
    queryKey: circleKey(userId, day),
    queryFn: () => getCircleTonight(day),
    staleTime: 0,
  })
}

/** What a failed write did: `permanent` means the server refused it (it will never work), otherwise retrying may. */
export type WriteFailure = { action: 'light' | 'bleat' | 'pray' | 'cheer'; permanent: boolean }

/**
 * The four Circle writes. Each updates the screen at once, sends one idempotent server call and rolls back to the
 * previous cache if the call fails (`onFailure` says why, so the screen can offer a retry). Everything is keyed by the
 * user and day captured when the tap happened, so an account switch or a new day mid-request cannot touch another
 * user's cache or quests: the quest events fire only while that same user is still the one the quest store has loaded.
 */
export function useCircleFire(day: string, onFailure?: (f: WriteFailure) => void) {
  const qc = useQueryClient()
  const userId = useUserId()
  const key = circleKey(userId, day)

  const optimistic = useCallback(
    async (update: (t: CircleTonight) => CircleTonight) => {
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<CircleTonight>(key)
      if (before) qc.setQueryData(key, update(before))
      return { before }
    },
    [qc, key],
  )
  const rollback =
    (action: WriteFailure['action']) =>
    (e: unknown, _v: unknown, ctx?: { before?: CircleTonight }) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before)
      onFailure?.({ action, permanent: isPermanentCircleError(e) })
    }
  const settle = () => qc.invalidateQueries({ queryKey: key })
  const stillMe = () => getBoundQuestUser() === userId

  const light = useMutation({
    mutationFn: () => lightCircleFire(day),
    onMutate: () => optimistic((t) => withLit(t, userId, new Date().toISOString())),
    onError: rollback('light'),
    onSuccess: () => {
      if (stillMe()) questEvents.circleFireLit()
    },
    onSettled: settle,
  })
  const bleat = useMutation({
    mutationFn: (to: string) => bleatCircleMember(to, day),
    onError: rollback('bleat'),
    onSettled: settle,
  })
  const pray = useMutation({
    mutationFn: (requestId: string) => prayForRequest(requestId),
    onMutate: (requestId) => optimistic((t) => withPrayed(t, requestId, userId)),
    onError: rollback('pray'),
    onSuccess: () => {
      if (stillMe()) questEvents.circlePrayed()
    },
    onSettled: settle,
  })
  const cheer = useMutation({
    mutationFn: (requestId: string) => cheerPraise(requestId),
    onMutate: (requestId) => optimistic((t) => withCheered(t, requestId)),
    onError: rollback('cheer'),
    onSettled: settle,
  })

  return {
    light: light.mutate,
    bleat: bleat.mutate,
    pray: pray.mutate,
    cheer: cheer.mutate,
    /** True while the fire is being lit, so a double tap sends one call. */
    lighting: light.isPending,
  }
}
