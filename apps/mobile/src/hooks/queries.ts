/**
 * React Query hooks — the only place screens should get server data from.
 * Query keys live in `qk` so invalidation (including realtime) stays consistent.
 */
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { getLastPosition, getLastTranslation } from '../lib/reader-prefs'
import { useCallback, useEffect, useRef } from 'react'
import { Alert, Image } from 'react-native'
import { newPostId } from '../lib/circle-wall'
import { currentDayNumber } from '../lib/study-day'
import { seated } from '../lib/welcome-store'
import { supabase } from '../lib/supabase'
import { errorText } from '../lib/time-limit'
import { useAuthContext, useUserId } from './use-auth-context'
import { track } from '../lib/analytics'
import { useShowPaywallAfterFirstReading } from './use-paywall'
import type { Feed } from '../lib/circle-feed'
import * as circles from '../services/circles'
import * as study from '../services/study'
import * as refl from '../services/reflections'
import * as notes from '../services/annotations'
import * as notif from '../services/notifications'
import * as scripture from '../services/scripture'
import * as chat from '../services/chat'
import { getGifts, getMixedToday } from '../services/rewards'
import { questEvents } from '../lib/quest-events'
import { getStreak, getStreakHistory, openStreak } from '../services/streak'
import { getSeen, noteSeen } from '../lib/moments'
import { currentStreak } from '../lib/streak'
import { getChapter } from '../services/bibleAPI'
import type { TranslationId } from '../types/bible'
import type { CircleMember, DayCompletion, NotificationPrefs } from '../types/db'

/** For a write whose screen shows nothing of it: it is put back, and this says so. */
const tell = (e: Error) => Alert.alert('Not saved', errorText(e))

export const qk = {
  circle: (userId: string) => ['circle', userId] as const,
  news: (userId: string) => ['circleNews', userId] as const,
  members: (circleId: string) => ['members', circleId] as const,
  activity: (circleId: string) => ['activity', circleId] as const,
  circleStudy: (circleId: string) => ['circleStudy', circleId] as const,
  studies: ['studies'] as const,
  completions: (csId: string) => ['completions', csId] as const,
  dayReflections: (csId: string, day: number) => ['reflections', 'day', csId, day] as const,
  chapterReflections: (circleId: string, bookId: string, chapter: number) =>
    ['reflections', 'chapter', circleId, bookId, chapter] as const,
  prayers: (circleId: string) => ['prayers', circleId] as const,
  chapter: (t: TranslationId, bookId: string, chapter: number) =>
    ['bible', t, bookId, chapter] as const,
  bookmarks: ['bookmarks'] as const,
  readingPosition: ['readingPosition'] as const,
  prefs: (userId: string) => ['prefs', userId] as const,
  conversations: ['conversations'] as const,
  messages: (conversationId: string) => ['messages', conversationId] as const,
  seeds: ['seeds'] as const,
  streak: (userId: string) => ['streak', userId] as const,
}

// ---------------------------------------------------------------- circle

export function useMyCircle() {
  const { userId } = useAuthContext()
  return useQuery({
    queryKey: qk.circle(userId ?? 'anon'),
    queryFn: () => circles.getMyCircle(userId!),
    enabled: !!userId,
  })
}

/** Use inside (tabs) where a circle is guaranteed by the layout guard. */
export function useCircle() {
  const { data } = useMyCircle()
  if (!data) throw new Error('useCircle used outside a circle-guarded route')
  return data
}

/** `circleId` is undefined for a player with no circle yet: the query then stays idle. */
export function useMembers(circleId: string | undefined) {
  return useQuery({
    queryKey: qk.members(circleId ?? ''),
    queryFn: () => circles.getMembers(circleId!),
    enabled: !!circleId,
  })
}

/** The circle's news. `data` is null on a server without it. */
export function useCircleFeed() {
  const circleId = useMyCircle().data?.id
  return useQuery({
    queryKey: qk.activity(circleId ?? ''),
    queryFn: circles.getActivity,
    enabled: !!circleId,
    staleTime: 0, // others move it
  })
}

/** The note is saved either way; a share that fails says so and can be tried again. */
export function useShareNote() {
  const qc = useQueryClient()
  const share = useMutation({
    networkMode: 'always', // offline it fails at once, and is said
    mutationFn: circles.shareNote,
    onError: (e: Error, vars) =>
      Alert.alert(
        'Couldn’t share your note',
        /too many posts/.test(e.message)
          ? 'You’ve shared 10 today. Try again tomorrow.'
          : 'Your note is saved. Try sharing it again.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Try again', onPress: () => share.mutate(vars) },
        ],
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['activity'] }),
  })
  return share.mutate
}

/** Deletes my shared note, or hides another's by reporting it: gone at once, back if the server does not take it. */
export function useChangeNote() {
  const qc = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: circles.changeNote,
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: ['activity'] })
      const before = qc.getQueriesData<Feed | null>({ queryKey: ['activity'] })
      qc.setQueriesData<Feed | null>({ queryKey: ['activity'] }, (f) =>
        f ? { ...f, items: f.items.filter((i) => i.noteId !== id) } : f,
      )
      return { before }
    },
    onError: (e, _v, ctx) => {
      ctx?.before.forEach(([key, data]) => qc.setQueryData(key, data))
      tell(e)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['activity'] }),
  })
}

export function useCreateCircle() {
  const qc = useQueryClient()
  const userId = useUserId()
  return useMutation({
    mutationFn: circles.createCircle,
    onSuccess: (c) => {
      qc.setQueryData(qk.circle(userId), c)
      seated()
      void qc.invalidateQueries({ queryKey: ['streak'] }) // it is the circle’s from now on
      qc.setQueryData(qk.news(userId), null) // the server takes it as told
    },
    // the answer may be all that was lost: then I am in one
    onError: () => qc.invalidateQueries({ queryKey: qk.circle(userId) }),
  })
}

export function useJoinCircle() {
  const qc = useQueryClient()
  const userId = useUserId()
  return useMutation({
    mutationFn: circles.joinCircle,
    onSuccess: (c) => {
      qc.setQueryData(qk.circle(userId), c)
      seated()
      void qc.invalidateQueries({ queryKey: ['streak'] }) // it is the circle’s from now on
      qc.setQueryData(qk.news(userId), null) // the server takes it as told
    },
    // the answer may be all that was lost: then I am in one
    onError: () => qc.invalidateQueries({ queryKey: qk.circle(userId) }),
  })
}

export function useLeaveCircle() {
  const qc = useQueryClient()
  const userId = useUserId()
  return useMutation({
    mutationFn: circles.leaveCircle,
    onSuccess: () => {
      qc.setQueryData(qk.circle(userId), null)
      void qc.invalidateQueries({ queryKey: ['streak'] })
    },
  })
}

/** Whatever says who is in the circle, or what it is called: asked again. */
export function refreshCircle(qc: QueryClient) {
  for (const kind of ['circle', 'members', 'circleTonight', 'circleWall', 'streak', 'activity'])
    void qc.invalidateQueries({ queryKey: [kind] })
}

/** What only the owner may do. After an error too: I may not be the owner any more. */
export function useChangeCircle() {
  const qc = useQueryClient()
  const userId = useUserId()
  return useMutation({
    mutationFn: circles.changeCircle,
    onSuccess: (c, change) => {
      qc.setQueryData(qk.circle(userId), c)
      if (change.do === 'remove')
        qc.setQueryData<CircleMember[]>(qk.members(c.id), (all) =>
          all?.filter((m) => m.user_id !== change.userId),
        )
    },
    onSettled: () => refreshCircle(qc),
  })
}

/** What I have to be told once about my circle. Null too on a server that does not say. */
export function useCircleNews() {
  const { userId } = useAuthContext()
  return useQuery({
    queryKey: qk.news(userId ?? ''),
    queryFn: () => circles.getNews(userId!),
    enabled: !!userId,
    staleTime: 0, // each opening of the app looks
  })
}

/** Told. If the server does not hear of it, the next opening tells it again. */
export function useNewsSeen() {
  const qc = useQueryClient()
  const userId = useUserId()
  return useMutation({
    mutationFn: () => circles.markNewsSeen(userId),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: qk.news(userId) })
      qc.setQueryData(qk.news(userId), null)
    },
  })
}

/**
 * Subscribes to the circle's activity stream. Every meaningful action writes an
 * activity row (via DB triggers), so one channel is enough to keep Home and
 * Study fresh while the app is open.
 */
// supabase.channel(topic) returns the EXISTING channel for a topic, and removeChannel is async, so a re-run of the
// effect (new onMilestone, StrictMode, Fast Refresh) would get the still-subscribed old channel and `.on()` would throw
// "cannot add `postgres_changes` callbacks ... after `subscribe()`". A unique topic per subscription avoids the reuse.
let channelSeq = 0

export function useCircleRealtime(circleId: string | undefined, onMilestone?: () => void) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!circleId) return
    const channel = supabase
      .channel(`circle:${circleId}:${++channelSeq}`)
      // The Circle tab: a member lit the fire or prayed/cheered (RLS limits these to this circle's members).
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'circle_fire_lights',
          filter: `circle_id=eq.${circleId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ['circleTonight'] })
          qc.invalidateQueries({ queryKey: ['streak'] })
          qc.invalidateQueries({ queryKey: qk.activity(circleId) })
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'encouragements',
          filter: `circle_id=eq.${circleId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ['circleTonight'] })
          qc.invalidateQueries({ queryKey: ['circleWall'] })
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity',
          filter: `circle_id=eq.${circleId}`,
        },
        (payload) => {
          if ((payload.new as { kind?: string }).kind === 'milestone') onMilestone?.()
          // a new prayer request or praise
          qc.invalidateQueries({ queryKey: ['circleWall'] })
          qc.invalidateQueries({ queryKey: ['circleTonight'] })
          qc.invalidateQueries({ queryKey: qk.activity(circleId) })
          qc.invalidateQueries({ queryKey: ['completions'] })
          qc.invalidateQueries({ queryKey: ['reflections'] })
          qc.invalidateQueries({ queryKey: qk.prayers(circleId) })
          qc.invalidateQueries({ queryKey: qk.members(circleId) })
          qc.invalidateQueries({ queryKey: qk.circleStudy(circleId) })
        },
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [circleId, qc, onMilestone])
}

/**
 * Who comes, goes and owns, the name, the code and whether it is open: each touches the circle's row. My own news reaches me after I
 * have been removed too. A channel of its own, and only `on` a server that has these tables in realtime: one it does not know would
 * take the other subscriptions down with it.
 */
export function useCircleChanges(circleId: string | undefined, on: boolean) {
  const qc = useQueryClient()
  const { userId } = useAuthContext()
  useEffect(() => {
    if (!circleId || !userId || !on) return
    const row = (event: 'UPDATE' | '*', table: string, filter: string, heard: () => void) =>
      [{ event, schema: 'public', table, filter }, heard] as const
    const news = () => {
      void qc.invalidateQueries({ queryKey: qk.news(userId) })
      refreshCircle(qc)
    }
    const channel = supabase
      .channel(`circle-changes:${circleId}:${++channelSeq}`)
      .on(
        'postgres_changes',
        ...row('UPDATE', 'circles', `id=eq.${circleId}`, () => refreshCircle(qc)),
      )
      .on('postgres_changes', ...row('*', 'circle_news', `user_id=eq.${userId}`, news))
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [circleId, userId, on, qc])
}

// ---------------------------------------------------------------- study

export function useCircleStudy(circleId: string | undefined) {
  return useQuery({
    queryKey: qk.circleStudy(circleId ?? ''),
    queryFn: () => study.getActiveCircleStudy(circleId!),
    enabled: !!circleId,
  })
}

export function useStudies() {
  return useQuery({ queryKey: qk.studies, queryFn: study.listStudies })
}

export function useStartStudy(circleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: study.startStudy,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.circleStudy(circleId) }),
  })
}

export function useCompletions(csId: string | undefined) {
  return useQuery({
    queryKey: qk.completions(csId ?? ''),
    queryFn: () => study.getCompletions(csId!),
    enabled: !!csId,
  })
}

/** Marking a study day as read is the app's "completed reading": it can open the one-time paywall. */
export function useMarkDayComplete(csId: string) {
  const qc = useQueryClient()
  const userId = useUserId()
  const showPaywall = useShowPaywallAfterFirstReading()
  return useMutation({
    mutationFn: (day: number) => study.markDayComplete(csId, day),
    onSuccess: (_data, day) => {
      if (day === 1) track('first_lesson_completed')
      if (day === 7) track('day_7_completed')
      void showPaywall()
    },
    onMutate: async (day) => {
      // Optimistic: the checkmark should feel instant.
      const key = qk.completions(csId)
      await qc.cancelQueries({ queryKey: key })
      const before = qc.getQueryData<DayCompletion[]>(key)
      qc.setQueryData(key, (old: DayCompletion[] = []) => [
        ...old,
        {
          user_id: userId,
          circle_study_id: csId,
          day_number: day,
          completed_at: new Date().toISOString(),
        },
      ])
      return { before }
    },
    // the screen says so; the check must not stay
    onError: (_e, _day, ctx) => qc.setQueryData(qk.completions(csId), ctx?.before ?? []),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: qk.completions(csId) }),
        qc.invalidateQueries({ queryKey: qk.seeds }),
        qc.invalidateQueries({ queryKey: ['streak'] }),
      ]),
  })
}

// ---------------------------------------------------------------- streak and gifts

/** The circle's streak, the only one there is. Null: a server without it. Under ['streak', …] so whatever counts refreshes it. */
export const sharedStreakQuery = (userId: string) =>
  queryOptions({
    queryKey: [...qk.streak(userId), 'shared'],
    queryFn: async () => {
      const s = await openStreak(getSeen())
      if (s) noteSeen(userId, s.seen)
      return s
    },
    staleTime: 0, // others move it
  })

export function useSharedStreak() {
  const { userId } = useAuthContext()
  return useQuery({ ...sharedStreakQuery(userId ?? ''), enabled: !!userId })
}

/**
 * The streak's number; undefined while it is not known. On a server without the shared streak the personal one: until it loads
 * (or offline) the device calculation over `completedAt`.
 */
export function useStreak(completedAt: readonly string[]): number | undefined {
  const shared = useSharedStreak().data
  const q = useQuery({
    queryKey: qk.streak(useUserId()),
    queryFn: getStreak,
    enabled: shared === null,
  })
  if (shared !== null) return shared?.n
  return q.isError ? currentStreak(completedAt) : (q.data ?? currentStreak(completedAt))
}

/** All my completions and old freeze days. Under ['streak', …] so finishing a day refreshes it. */
export const streakHistoryQuery = (userId: string) =>
  queryOptions({
    queryKey: [...qk.streak(userId), 'history'],
    queryFn: () => getStreakHistory(userId),
  })

export function useStreakHistory() {
  return useQuery(streakHistoryQuery(useUserId()))
}

/** The newest gifts for the pasture (lib/rewards.ts). */
export function useGifts() {
  const userId = useUserId()
  return useQuery({
    queryKey: [...qk.seeds, 'gifts', userId],
    queryFn: getGifts,
    enabled: !!userId,
  })
}

/** Mixed seeds given today. `on`: the server gives gifts. */
export function useMixedToday(on: boolean) {
  const userId = useUserId()
  return useQuery({
    queryKey: [...qk.seeds, 'mixed-today', userId],
    queryFn: getMixedToday,
    enabled: !!userId && on,
  })
}

// ---------------------------------------------------------------- reflections & prayer

export function useDayReflections(csId: string | undefined, day: number | undefined) {
  return useQuery({
    queryKey: qk.dayReflections(csId ?? '', day ?? 0),
    queryFn: () => refl.getDayReflections(csId!, day!),
    enabled: !!csId && !!day,
  })
}

export function useChapterReflections(circleId: string, bookId: string, chapter: number) {
  return useQuery({
    queryKey: qk.chapterReflections(circleId, bookId, chapter),
    queryFn: () => refl.getChapterReflections(circleId, bookId, chapter),
  })
}

/** The same words sent again (the answer was lost) keep their id, so they are saved once. Edited or new words get a new one. */
function useWordsId() {
  const ids = useRef(new Map<string, string>()).current
  const idFor = useCallback(
    (words: string) => {
      const id = ids.get(words) ?? newPostId()
      ids.set(words, id)
      return id
    },
    [ids],
  )
  const saved = useCallback((words: string) => void ids.delete(words), [ids])
  return { idFor, saved }
}

export function useCreateReflection() {
  const qc = useQueryClient()
  const { idFor, saved } = useWordsId()
  return useMutation({
    mutationFn: (r: Omit<refl.NewReflection, 'id'>) =>
      refl.createReflection({ ...r, id: idFor(JSON.stringify(r)) }),
    onSuccess: (_d, vars) => {
      saved(JSON.stringify(vars))
      // A reflection on a study day is the day's question answered.
      if (vars.dayNumber != null) questEvents.questionAnswered()
      return Promise.all([
        qc.invalidateQueries({ queryKey: ['reflections'] }),
        qc.invalidateQueries({ queryKey: qk.seeds }),
        qc.invalidateQueries({ queryKey: ['streak'] }),
      ])
    },
  })
}

export function useDeleteReflection() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: refl.deleteReflection,
    onError: tell,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reflections'] }),
  })
}

export function useEncourage() {
  const qc = useQueryClient()
  const { idFor, saved } = useWordsId()
  return useMutation({
    mutationFn: (p: Omit<Parameters<typeof refl.encourage>[0], 'id'>) =>
      refl.encourage({ ...p, id: idFor(JSON.stringify(p)) }),
    onError: tell,
    onSuccess: (_d, vars) => {
      saved(JSON.stringify(vars))
      qc.invalidateQueries({ queryKey: ['reflections'] })
      qc.invalidateQueries({ queryKey: qk.prayers(vars.circleId) })
    },
  })
}

/** `refetchInterval`: how often to look again, in ms. */
export function usePrayerRequests(
  circleId: string | undefined,
  refetchInterval: number | false = false,
) {
  return useQuery({
    refetchInterval,
    queryKey: qk.prayers(circleId ?? ''),
    queryFn: () => refl.getPrayerRequests(circleId!),
    enabled: !!circleId,
  })
}

export function useCreatePrayerRequest(circleId: string) {
  const qc = useQueryClient()
  const { idFor, saved } = useWordsId()
  return useMutation({
    mutationFn: (body: string) => refl.createPrayerRequest(idFor(body), circleId, body),
    onSuccess: (_d, body) => {
      saved(body)
      return qc.invalidateQueries({ queryKey: qk.prayers(circleId) })
    },
  })
}

export function useMarkPrayerAnswered(circleId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: refl.markPrayerAnswered,
    onError: tell,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.prayers(circleId) }),
  })
}

// ---------------------------------------------------------------- bible

export function useChapter(translation: TranslationId, bookId: string, chapter: number) {
  return useQuery({
    queryKey: qk.chapter(translation, bookId, chapter),
    queryFn: () => getChapter(translation, bookId, chapter),
    staleTime: Infinity,
  })
}

export function useBookmarks() {
  return useQuery({ queryKey: qk.bookmarks, queryFn: notes.getBookmarks })
}

export function useToggleBookmark() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (p: { bookId: string; chapter: number; verse: number; on: boolean }) =>
      notes.toggleBookmark(p.bookId, p.chapter, p.verse, p.on),
    onError: tell,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.bookmarks }),
  })
}

export function useReadingPosition() {
  return useQuery({
    queryKey: qk.readingPosition,
    queryFn: notes.getReadingPosition,
    staleTime: Infinity,
  })
}

// ---------------------------------------------------------------- launch warm-up

/**
 * Runs just after the first tab has painted (use-warm-tabs.ts): loads the circle's
 * data and the Bible chapter the user was last reading, for the screens behind the tabs.
 * Uses the same keys/fns as the hooks above, so the screens read from cache.
 */
export async function prefetchLaunchData(qc: QueryClient, circleId: string) {
  const home = (async () => {
    const members = (async () => {
      const list = await qc.fetchQuery({
        queryKey: qk.members(circleId),
        queryFn: () => circles.getMembers(circleId),
      })
      // Download avatar photos too, so Home's faces don't pop in after the splash.
      const uris = list.map((m) => m.profile?.avatar_url).filter((u): u is string => !!u)
      await Promise.allSettled(uris.map((u) => Image.prefetch(u)))
    })().catch(() => undefined) // it may fail before anyone waits for it
    const cs = await qc.fetchQuery({
      queryKey: qk.circleStudy(circleId),
      queryFn: () => study.getActiveCircleStudy(circleId),
    })
    const day = cs ? currentDayNumber(cs) : undefined
    await Promise.allSettled([
      members,
      qc.prefetchQuery({
        queryKey: qk.activity(circleId),
        queryFn: circles.getActivity,
      }),
      qc.prefetchQuery({
        queryKey: qk.prayers(circleId),
        queryFn: () => refl.getPrayerRequests(circleId),
      }),
      cs &&
        qc.prefetchQuery({
          queryKey: qk.completions(cs.id),
          queryFn: () => study.getCompletions(cs.id),
        }),
      cs &&
        day &&
        qc.prefetchQuery({
          queryKey: qk.dayReflections(cs.id, day),
          queryFn: () => refl.getDayReflections(cs.id, day),
        }),
    ])
  })()

  const bible = (async () => {
    let pos = getLastPosition()
    if (!pos) {
      const server = await qc.fetchQuery({
        queryKey: qk.readingPosition,
        queryFn: notes.getReadingPosition,
      })
      pos = server
        ? { bookId: server.book_id, chapter: server.chapter }
        : { bookId: 'JHN', chapter: 1 }
    }
    const { bookId, chapter } = pos
    const t = getLastTranslation()
    await Promise.all([
      qc.prefetchQuery({
        queryKey: qk.chapter(t, bookId, chapter),
        queryFn: () => getChapter(t, bookId, chapter),
        staleTime: Infinity,
      }),
      qc.prefetchQuery({
        queryKey: qk.chapterReflections(circleId, bookId, chapter),
        queryFn: () => refl.getChapterReflections(circleId, bookId, chapter),
      }),
    ])
  })()

  await Promise.allSettled([home, bible])
}

// ---------------------------------------------------------------- notifications

export function usePrefs() {
  const userId = useUserId()
  return useQuery({ queryKey: qk.prefs(userId), queryFn: () => notif.getPrefs(userId) })
}

export function useUpdatePrefs() {
  const qc = useQueryClient()
  const userId = useUserId()
  return useMutation({
    mutationFn: (patch: Partial<NotificationPrefs>) => notif.updatePrefs(userId, patch),
    onMutate: (patch) => {
      const previous = qc.getQueryData<NotificationPrefs>(qk.prefs(userId))
      qc.setQueryData(qk.prefs(userId), (old: NotificationPrefs | undefined) =>
        old ? { ...old, ...patch } : old,
      )
      return { previous }
    },
    // Put the old value back right away; the refetch below only confirms it.
    onError: (_e, _patch, ctx) => qc.setQueryData(qk.prefs(userId), ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.prefs(userId) }),
  })
}

// ---------------------------------------------------------------- scripture

/** Mood / free-text Scripture search via apps/server. A mutation: each tap is a fresh search. */
export function useScriptureSearch() {
  return useMutation({ mutationFn: scripture.searchScripture })
}

// ---------------------------------------------------------------- scripture chat

export function useConversations() {
  return useQuery({ queryKey: qk.conversations, queryFn: chat.listConversations })
}

export function useConversationMessages(conversationId: string | undefined) {
  return useQuery({
    queryKey: qk.messages(conversationId ?? ''),
    queryFn: () => chat.getMessages(conversationId!),
    enabled: !!conversationId,
  })
}

export function useDeleteConversation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: chat.deleteConversation,
    onMutate: (id) => {
      const before = qc.getQueryData<chat.ConversationSummary[]>(qk.conversations)
      qc.setQueryData(
        qk.conversations,
        before?.filter((c) => c.id !== id),
      )
      return { before }
    },
    onError: (e, _id, ctx) => {
      qc.setQueryData(qk.conversations, ctx?.before)
      tell(e)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.conversations }),
  })
}
