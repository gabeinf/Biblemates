import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { OfflineNotice } from '../../../components/OfflineNotice'
import { TabError, TabErrorBoundary } from '../../../components/TabError'
import { Campfire, DuskScene } from '../../../components/circle/CircleScene'
import { FireCard } from '../../../components/circle/FireCard'
import { MembersRow } from '../../../components/circle/MembersRow'
import { CircleToast } from '../../../components/circle/parts'
import { CheerCard, PrayerWallCard } from '../../../components/circle/WallCards'
import { LambView } from '../../../components/ui/LambView'
import { haptic } from '../../../components/ui/haptics'
import { Clock } from '../../../components/quests/icons'
import { Box, OutlinedTitle, Txt } from '../../../components/quests/parts'
import {
  useCircleFire,
  useCircleTonight,
  useLocalDay,
  type WriteFailure,
} from '../../../hooks/use-circle-fire'
import { useUserId } from '../../../hooks/use-auth-context'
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
import { setTabBarTint } from '../../../lib/tab-bar'
import { SHEEP_TINTS } from '../../../lib/sheep-tint'
import { SEEDS_PER_QUEST } from '../../../lib/quests'
import { cc } from '../../../theme/circle'

export { TabErrorBoundary as ErrorBoundary }

const TOAST_MS = 2200
/** Reference y where the cheer/prayer cards start, and the height of one slot (a hidden card lets the next one close up). */
const WALL_TOP = 384
const PRAYER_SLOT = 100

type Pinned = { card: PrayerCard; seeds: number }

export default function CircleTab() {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const focused = useIsFocused()
  const userId = useUserId()
  const day = useLocalDay()
  const quests = useQuestState()
  const tonight = useCircleTonight(day)
  const { mood, play } = useSheepMood('idle')
  const [fontsOk, fontError] = useFonts({
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
    Rubik_800ExtraBold_Italic,
  })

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

  const data = tonight.data
  // Someone else lit while you watched: toast, and the sheep cheers (celebrates when it is the last one).
  const previous = useRef<CircleTonight | undefined>(undefined)
  useEffect(() => {
    if (!data) return
    const before = previous.current
    previous.current = data
    if (!before || before.circleId !== data.circleId) return
    const others = newlyLit(before.members, data.members).filter((m) => m.userId !== userId)
    if (!others.length) return
    say(TOAST.litNow(firstName(others[0].displayName)))
    play(isBonfire(data.members) ? CIRCLE_PLAYS.bonfire : CIRCLE_PLAYS.happy)
  }, [data, userId, say, play])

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
        if (fire.lighting) return
        haptic.success()
        fire.light()
        say(litTimeLabel(new Date().toISOString()))
        play(
          isBonfire(withLit(data, userId, '').members) ? CIRCLE_PLAYS.bonfire : CIRCLE_PLAYS.happy,
        )
      } else {
        haptic.tap()
        fire.bleat(m.userId)
        say(TOAST.bleat(firstName(m.displayName)))
        play(CIRCLE_PLAYS.bleat)
      }
    },
    [data, userId, fire, say, play],
  )

  const onPray = useCallback(
    (card: PrayerCard) => {
      haptic.success()
      const seeds = quests.done.includes('circle-prayed') ? 0 : SEEDS_PER_QUEST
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

  if (tonight.isError && !data) return <TabError onRetry={() => void tonight.refetch()} />
  // Text measured with a fallback font would clip once Rubik arrives, so draw nothing but the sky until it has.
  if (!fontsOk && !fontError)
    return <View testID="circle-fonts" style={{ flex: 1, backgroundColor: cc.skyTop }} />

  const members = data?.members ?? []
  const indexOf = (id: string) =>
    Math.max(
      0,
      members.findIndex((m) => m.userId === id),
    )
  const prayer = pinned?.card ?? data?.prayer ?? null
  const praise = data?.praise ?? null
  const bonfire = isBonfire(members)
  const praiseTop = prayer ? WALL_TOP + PRAYER_SLOT : WALL_TOP

  return (
    <View style={{ flex: 1, backgroundColor: cc.panel }}>
      {focused && <StatusBar style="light" />}
      <OfflineNotice topInset />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, minHeight: insets.top + 566 * u }}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={{ height: insets.top, backgroundColor: cc.skyTop }} />
        <View style={{ flex: 1 }}>
          <Box x={0} y={0}>
            <DuskScene width={299 * u} height={262 * u} />
          </Box>
          <Campfire bonfire={bonfire} />
          <Box testID="sheep-main" x={8} y={128} w={104} h={100}>
            <LambView view="front" size={104 * u} mood={mood} />
          </Box>
          <Box testID="sheep-friend" x={188} y={130} w={100} h={98}>
            <LambView view="front" size={100 * u} mood="happy" tint={SHEEP_TINTS.friend} />
          </Box>
          <Box testID="sheep-sleeper" x={100} y={108} w={82} h={80}>
            <LambView view="front" size={82 * u} mood="sleepy" tint={SHEEP_TINTS.sleeper} />
          </Box>
          <Box x={0} y={20} w={299} rise={0} style={{ alignItems: 'center' }}>
            <View
              testID="chip"
              accessible
              accessibilityLabel={`Day ${data?.streak ?? 1} together`}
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
                {`Day ${data?.streak ?? 1} together`}
              </Txt>
            </View>
          </Box>
          <Box x={0} y={46} w={299} rise={1} style={{ alignItems: 'center' }}>
            <View style={{ alignSelf: 'center' }}>
              <OutlinedTitle size={21}>THE EVENING CIRCLE</OutlinedTitle>
            </View>
          </Box>
          <View
            testID="panel"
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 246 * u,
              bottom: 0,
              borderTopLeftRadius: 16 * u,
              borderTopRightRadius: 16 * u,
              backgroundColor: cc.panel,
            }}
          />
          {data ? (
            <>
              <FireCard members={members} />
              <MembersRow members={members} youId={userId} onPress={onMember} />
              {prayer && (
                <PrayerWallCard
                  top={WALL_TOP}
                  rise={4}
                  prayer={prayer}
                  done={!!pinned}
                  seeds={pinned?.seeds ?? 0}
                  headTints={prayer.prayerUserIds.slice(0, 3).map((id) => indexOf(id))}
                  onPray={() => onPray(prayer)}
                />
              )}
              {praise && (
                <CheerCard
                  top={praiseTop}
                  rise={5}
                  praise={praise}
                  done={praise.cheered}
                  headTint={indexOf(praise.userId)}
                  onCheer={() => {
                    haptic.success()
                    fire.cheer(praise.id)
                    say(TOAST.cheered(firstName(praise.authorName)))
                    play(CIRCLE_PLAYS.cheered)
                  }}
                />
              )}
            </>
          ) : (
            <View
              testID="circle-loading"
              accessibilityLabel="Loading your circle"
              accessibilityRole="progressbar"
            />
          )}
          <CircleToast text={toast} />
        </View>
      </ScrollView>
    </View>
  )
}
