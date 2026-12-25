import { useCallback, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useIsFocused } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { OfflineNotice } from '../../../components/OfflineNotice'
import { TabErrorBoundary } from '../../../components/TabError'
import { TabScreen, useTighten } from '../../../components/TabScreen'
import { TabStatusBar } from '../../../components/TabStatusBar'
import { Campfire, DuskScene, Flock } from '../../../components/circle/CircleScene'
import { FireCard } from '../../../components/circle/FireCard'
import { MembersRow } from '../../../components/circle/MembersRow'
import { useLooks, useMyLook } from '../../../hooks/use-my-look'
import { CircleStatus, CircleToast, WallPlace } from '../../../components/circle/parts'
import { CheerCard, PrayerWallCard } from '../../../components/circle/WallCards'
import { PostSheet } from '../../../components/circle/PostSheet'
import { Wall, type WallActions } from '../../../components/circle/Wall'
import { useCircleWall, useWallWrites, type NewPost } from '../../../hooks/use-circle-wall'
import { newPostId } from '../../../lib/circle-wall'
import { haptic } from '../../../components/ui/haptics'
import { Clock } from '../../../components/quests/icons'
import { Box, OutlinedTitle, Txt, blank } from '../../../components/quests/parts'
import {
  useCircleFire,
  useCircleTonight,
  useLocalDay,
  type WriteFailure,
} from '../../../hooks/use-circle-fire'
import { useUserId } from '../../../hooks/use-auth-context'
import { useMyCircle, useSharedStreak } from '../../../hooks/queries'
import { RepairCard } from '../../../components/streak/RepairCard'
import { NoCircle } from '../../../components/circle/NoCircle'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useQuestState } from '../../../hooks/use-quest-state'
import { useSheepMood } from '../../../hooks/use-sheep-mood'
import {
  CIRCLE_PLAYS,
  TOAST,
  firstName,
  isBonfire,
  litTimeLabel,
  newlyLit,
  withLit,
  type CircleTonight,
  type PrayerCard,
  type TonightMember,
} from '../../../lib/circle-fire'
import { checkOnline } from '../../../lib/online'
import { setTabBarTint } from '../../../lib/tab-bar'
import { getRewards } from '../../../lib/rewards'
import { DEFAULT_LOOK, type SheepLook } from '../../../lib/sheepLook'
import { cc } from '../../../theme/circle'

export { TabErrorBoundary as ErrorBoundary }

const TOAST_MS = 2200

type Pinned = { card: PrayerCard; seeds: number }

/** `null` is the server saying "no circle". Undefined is not known yet: the real screen, with its cards still blank. */
export default function CircleTab() {
  const circle = useMyCircle()
  return circle.data === null ? <NoCircle /> : <CircleScreen circle={circle} />
}

/** Reference px below the status bar: the scene, then the pinned fire card 52 and members 56 with gaps of 12 and 10. */
const STILL = 246 + 130

function CircleScreen({ circle }: { circle: ReturnType<typeof useMyCircle> }) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  // On a short phone the scene slides up behind the title and the pinned gaps close.
  const tight = useTighten(insets.top + STILL * u, 50)
  const lift = tight * 0.75
  const focused = useIsFocused()
  const userId = useUserId()
  const day = useLocalDay()
  const quests = useQuestState()
  const tonight = useCircleTonight(day)
  const { mood, play } = useSheepMood('idle')
  const shared = useSharedStreak().data

  // Tonight of this very circle (a copy from one the player has left does not count), once everyone's sheep is known too.
  const found = tonight.data?.circleId === circle.data?.id ? tonight.data : undefined
  const mine = useMyLook()
  const others = useLooks((found?.members ?? []).map((m) => m.userId).filter((id) => id !== userId))
  const data = others && found
  const looks: Record<string, SheepLook> = { ...others, [userId]: mine }
  const failed = !found && !circle.isFetching && !tonight.isFetching
  const retry = () => {
    void checkOnline() // queries wait while we think we are offline: look again
    void circle.refetch() // known or not: the player may be in another one by now
    void tonight.refetch()
  }

  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const say = useCallback((text: string) => {
    clearTimeout(toastTimer.current)
    setToast(text)
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS)
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  // The prayed card stays on screen in its done state until the next visit; the server has already moved on.
  const [pinned, setPinned] = useState<Pinned | null>(null)
  const onFailure = useCallback(
    (f: WriteFailure) => {
      if (f.action === 'pray') setPinned(null)
      say(f.permanent ? 'That didn’t go through' : 'Couldn’t reach your circle. Try again')
    },
    [say],
  )
  const fire = useCircleFire(day, onFailure)

  // Someone else lit while you watched: toast, and the sheep cheers (celebrates when it is the last one).
  const previous = useRef<CircleTonight | undefined>(undefined)
  const heard = tonight.isFetchedAfterMount // not the saved copy: who lit since then is no news
  useEffect(() => {
    if (!data || !heard) return
    const before = previous.current
    previous.current = data
    if (!before || before.circleId !== data.circleId) return
    const others = newlyLit(before.members, data.members).filter((m) => m.userId !== userId)
    if (!others.length) return
    say(TOAST.litNow(firstName(others[0].displayName)))
    play(isBonfire(data.members) ? CIRCLE_PLAYS.bonfire : CIRCLE_PLAYS.happy)
  }, [data, heard, userId, say, play])

  useEffect(() => {
    if (!focused) return
    setTabBarTint({ bg: cc.tabBar, label: cc.tabLabel, active: cc.tabActive })
    return () => setTabBarTint(null)
  }, [focused])

  const onMember = useCallback(
    (m: TonightMember) => {
      if (!data) return
      if (m.lit) {
        haptic.tap()
        say(m.userId === userId ? litTimeLabel(m.litAt) : TOAST.litBy(firstName(m.displayName)))
        play(CIRCLE_PLAYS.happy)
      } else if (m.userId === userId) {
        if (shared !== null) {
          haptic.tap()
          return say(TOAST.study)
        }
        if (fire.lighting) return
        haptic.success()
        fire.light()
        say(litTimeLabel(new Date().toISOString()))
        play(
          isBonfire(withLit(data, userId, '').members) ? CIRCLE_PLAYS.bonfire : CIRCLE_PLAYS.happy,
        )
      } else if (!m.nudged) {
        haptic.tap()
        fire.bleat(m.userId)
        say(TOAST.nudge(firstName(m.displayName)))
        play(CIRCLE_PLAYS.bleat)
      }
    },
    [data, userId, fire, shared, say, play],
  )

  const onPray = useCallback(
    (card: PrayerCard) => {
      haptic.success()
      const seeds = quests.done.includes('circle-prayed') ? 0 : getRewards().quest.n
      setPinned({
        card: {
          ...card,
          prayedCount: card.prayedCount + 1,
          prayerUserIds: [...card.prayerUserIds, userId],
          newCount: Math.max(0, card.newCount - 1),
        },
        seeds,
      })
      fire.pray(card.id)
      say(TOAST.prayed(firstName(card.authorName)))
      play(CIRCLE_PLAYS.prayed)
    },
    [fire, quests.done, userId, say, play],
  )

  const wall = useCircleWall()
  // Wall authors beyond the members shown are looked up on their own, so the circle never waits for them.
  const authors = useLooks(
    [...new Set((wall.data ?? []).map((p) => p.userId))].filter(
      (id) => id !== userId && !found?.members.some((m) => m.userId === id),
    ),
  )
  Object.assign(looks, authors, others, { [userId]: mine })
  // The words stay in `draft` until the server has them; a failed send brings the sheet back with them.
  const [draft, setDraft] = useState<(NewPost & { error?: string }) | null>(null)
  const writes = useWallWrites(
    (post, e) => {
      const error = /too many posts/.test(e.message)
        ? 'You’ve shared 10 today. Try again tomorrow'
        : 'Couldn’t share it. Try again'
      setDraft({ ...post, error })
    },
    () => say('Couldn’t reach your circle. Try again'),
  )
  const [wallSeeds, setWallSeeds] = useState<Record<string, number>>({})
  const onCheer = (id: string, author: string | null) => {
    haptic.success()
    fire.cheer(id)
    say(TOAST.cheered(firstName(author)))
    play(CIRCLE_PLAYS.cheered)
  }
  const wallActions: WallActions = {
    onPray: (post) => {
      haptic.success()
      const seeds = quests.done.includes('circle-prayed') ? 0 : getRewards().quest.n
      setWallSeeds((s) => ({ ...s, [post.id]: seeds }))
      fire.pray(post.id)
      say(TOAST.prayed(firstName(post.authorName)))
      play(CIRCLE_PLAYS.prayed)
    },
    onCheer: (post) => onCheer(post.id, post.authorName),
    onDelete: (post) => writes.change({ action: 'delete', id: post.id }),
    onAnswer: (post) => writes.change({ action: 'answer', id: post.id }),
    onReport: (post) => writes.change({ action: 'report', id: post.id }),
  }


  const members = data?.members ?? []
  const lookOf = (id: string) => looks[id] ?? DEFAULT_LOOK
  const prayer = pinned?.card ?? data?.prayer ?? null
  const praise = data?.praise ?? null
  const bonfire = isBonfire(members)

  return (
    <View style={{ flex: 1, backgroundColor: cc.panel }}>
      <TabStatusBar focused={focused} style="light" />
      <OfflineNotice topInset />
      <TabScreen
        // the art runs on to y 262; the panel covers it from 246
        headerHeight={276 - lift}
        statusColor={cc.skyTop}
        panelColor={cc.panel}
        header={
          <>
            <Box x={0} y={-lift} w={299} h={262}>
              <DuskScene width={299 * u} height={262 * u} />
              {data ? (
                <Flock
                  members={members}
                  youId={userId}
                  mood={mood}
                  looks={looks}
                  fire={<Campfire bonfire={bonfire} />}
                />
              ) : (
                <Campfire bonfire={bonfire} />
              )}
            </Box>
            <Box x={0} y={20 - lift * 0.4} w={299} rise={0} style={{ alignItems: 'center' }}>
              <View
                testID="chip"
                accessible
                accessibilityLabel={data ? `Day ${data.streak} together` : 'Days together'}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5 * u,
                  backgroundColor: cc.chip,
                  borderRadius: 99,
                  paddingVertical: 3 * u,
                  paddingHorizontal: 10 * u,
                }}
              >
                <Clock size={12 * u} />
                <Txt testID="chip-text" size={10} weight={700} color={cc.white} numberOfLines={1}>
                  {`Day ${data?.streak ?? blank(2)} together`}
                </Txt>
              </View>
            </Box>
            <Box x={0} y={46 - lift * 0.6} w={299} rise={1} style={{ alignItems: 'center' }}>
              <View style={{ alignSelf: 'center' }}>
                <OutlinedTitle size={21}>THE EVENING CIRCLE</OutlinedTitle>
              </View>
            </Box>
          </>
        }
        front={<CircleToast text={toast} y={222 - lift} />}
        pinned={
          <View style={{ paddingTop: (12 - tight * 0.15) * u }}>
            {data ? (
              <>
                <FireCard members={members} />
                <MembersRow
                  members={members}
                  youId={userId}
                  onPress={onMember}
                  looks={looks}
                  gap={10 - tight * 0.1}
                  byStudy={shared !== null}
                />
              </>
            ) : (
              <CircleStatus error={failed} gap={10 - tight * 0.1} onRetry={retry} />
            )}
          </View>
        }
      >
        {data && shared?.repair && <RepairCard s={shared} />}
        {data && wall.data ? (
          <Wall
            posts={wall.data}
            youId={userId}
            looks={looks}
            seeds={wallSeeds}
            adding={writes.posting}
            onAdd={(kind) => setDraft((d) => d ?? { id: newPostId(), kind, text: '' })}
            {...wallActions}
          />
        ) : data && !wall.isPending ? (
          <>
            {prayer && (
              <PrayerWallCard
                rise={4}
                prayer={prayer}
                done={!!pinned}
                seeds={pinned?.seeds ?? 0}
                heads={prayer.prayerUserIds.slice(0, 3).map(lookOf)}
                onPray={() => onPray(prayer)}
              />
            )}
            {praise && (
              <CheerCard
                rise={5}
                praise={praise}
                done={praise.cheered}
                head={lookOf(praise.userId)}
                onCheer={() => onCheer(praise.id, praise.authorName)}
              />
            )}
          </>
        ) : (
          !failed && <WallPlace />
        )}
      </TabScreen>
      {draft && (
        <PostSheet
          kind={draft.kind}
          text={draft.text}
          error={draft.error}
          visible={focused}
          onChange={(text) =>
            // edited after a failure: a new post, in case the first one did reach the server
            setDraft((d) => d && { ...d, id: d.error ? newPostId() : d.id, text, error: undefined })
          }
          onClose={() => setDraft(null)}
          onSend={() => {
            haptic.success()
            writes.post({ id: draft.id, kind: draft.kind, text: draft.text })
            setDraft(null)
          }}
        />
      )}
    </View>
  )
}
