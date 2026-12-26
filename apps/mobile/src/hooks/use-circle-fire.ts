import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import {
  newNight,
  withCheered,
  withLit,
  withNudged,
  withPrayed,
  type CircleTonight,
} from '../lib/circle-fire'
import { withReacted, type WallPost } from '../lib/circle-wall'
import { getBoundQuestUser } from '../lib/quest-store'
import { wallKey } from './use-circle-wall'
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

const autoLit = new Set<string>() // `${userId}|${day}`: one auto-light call per user and local day

/**
 * Only for a server without the shared streak (`enabled`): there studying lights the fire, by itself.
 * "Logged in for the day" is lighting the fire: on the first foreground of each local day (and at midnight while open)
 * the signed-in member's fire is lit once. The server call is idempotent, so a restart or a second device is harmless;
 * a failed call (offline) is tried again on the next foreground. It fires the same quest event as a tap.
 */
export function useAutoLightFire(userId: string | null, enabled: boolean) {
  const qc = useQueryClient()
  const day = useLocalDay()
  useEffect(() => {
    if (!enabled || !userId) return
    const attempt = () => {
      const d = dayKey(new Date())
      const k = `${userId}|${d}`
      if (autoLit.has(k)) return
      autoLit.add(k)
      lightCircleFire(d).then(
        () => {
          if (getBoundQuestUser() === userId) questEvents.circleFireLit()
          qc.invalidateQueries({ queryKey: circleKey(userId, d) })
          qc.invalidateQueries({ queryKey: ['seeds'] }) // a night of the weekly quest
        },
        (e) => {
          if (!isPermanentCircleError(e)) autoLit.delete(k)
        },
      )
    }
    attempt()
    const sub = AppState.addEventListener('change', (s) => s === 'active' && attempt())
    return () => sub.remove()
  }, [enabled, userId, day, qc])
}

/** Tonight's fire, members, the wall and the cheer card, in one server read. */
export const tonightQuery = (qc: QueryClient, userId: string, day: string) =>
  queryOptions({
    queryKey: circleKey(userId, day),
    queryFn: () => getCircleTonight(day),
    // staleTime 0: the fire is live, so coming back to the app (or the tab) always shows tonight as it is now.
    staleTime: 0,
    // A new day starts from the last night we know, with every fire out, until the server answers.
    initialData: () => {
      const last = qc
        .getQueriesData<CircleTonight>({ queryKey: ['circleTonight', userId] })
        .filter(([key, t]) => t && String(key[2]) < day)
        .sort(([a], [b]) => String(b[2]).localeCompare(String(a[2])))[0]?.[1]
      return last && newNight(last)
    },
    initialDataUpdatedAt: 0,
  })

/**
 * Asked with everything else at launch, not when the Circle tab opens: the tab is whole sooner, and with a server that never answers
 * it can say so 10 seconds after the launch instead of 10 seconds after the splash. `off`: known to have no circle.
 */
export function useTonightEarly(userId: string | null, off: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (userId && !off) void qc.prefetchQuery(tonightQuery(qc, userId, dayKey(new Date())))
  }, [qc, userId, off])
}

/** How often the open Circle tab looks again: someone who leaves, or whose day ends, says nothing to the other phones. */
const LOOK_AGAIN_MS = 30_000

/** `watch`: the tab is in front. With nothing to show yet, "Try again" is the player's. */
export function useCircleTonight(day: string, watch = false) {
  return useQuery({
    ...tonightQuery(useQueryClient(), useUserId(), day),
    refetchInterval: (q) => watch && !!q.state.data && LOOK_AGAIN_MS,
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
    async (update: (t: CircleTonight) => CircleTonight, wall?: (w: WallPost[]) => WallPost[]) => {
      await qc.cancelQueries({ queryKey: key })
      if (wall) await qc.cancelQueries({ queryKey: wallKey(userId) })
      const before = qc.getQueryData<CircleTonight>(key)
      const wallBefore = qc.getQueryData<WallPost[] | null>(wallKey(userId))
      if (before) qc.setQueryData(key, update(before))
      if (wall && wallBefore) qc.setQueryData(wallKey(userId), wall(wallBefore))
      return { before, wallBefore: wall ? wallBefore : undefined }
    },
    [qc, key, userId],
  )
  const rollback =
    (action: WriteFailure['action']) =>
    (e: unknown, _v: unknown, ctx?: { before?: CircleTonight; wallBefore?: WallPost[] | null }) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before)
      if (ctx?.wallBefore) qc.setQueryData(wallKey(userId), ctx.wallBefore)
      onFailure?.({ action, permanent: isPermanentCircleError(e) })
    }
  const settle = () => {
    qc.invalidateQueries({ queryKey: wallKey(userId) })
    return qc.invalidateQueries({ queryKey: key })
  }
  const stillMe = () => getBoundQuestUser() === userId

  const light = useMutation({
    mutationFn: () => lightCircleFire(day),
    onMutate: () => optimistic((t) => withLit(t, userId, new Date().toISOString())),
    onError: rollback('light'),
    onSuccess: () => {
      if (stillMe()) questEvents.circleFireLit()
      qc.invalidateQueries({ queryKey: ['seeds'] })
    },
    onSettled: settle,
  })
  const bleat = useMutation({
    mutationFn: (to: string) => bleatCircleMember(to, day),
    onMutate: (to: string) => optimistic((t) => withNudged(t, to)),
    onError: rollback('bleat'),
    onSettled: settle,
  })
  const pray = useMutation({
    mutationFn: (requestId: string) => prayForRequest(requestId),
    onMutate: (requestId) =>
      optimistic(
        (t) => withPrayed(t, requestId, userId),
        (w) => withReacted(w, requestId, userId),
      ),
    onError: rollback('pray'),
    onSuccess: () => {
      if (stillMe()) questEvents.circlePrayed()
      qc.invalidateQueries({ queryKey: ['seeds'] })
      qc.invalidateQueries({ queryKey: ['streak'] }) // a prayer is a quest, and a quest is studying
    },
    onSettled: settle,
  })
  const cheer = useMutation({
    mutationFn: (requestId: string) => cheerPraise(requestId),
    onMutate: (requestId) =>
      optimistic(
        (t) => withCheered(t, requestId),
        (w) => withReacted(w, requestId, userId),
      ),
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
