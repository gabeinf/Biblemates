import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useIsFocused, useRouter } from 'expo-router'
import { useReducedMotion } from 'react-native-reanimated'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { TabErrorBoundary } from '../../../components/TabError'
import { DailyBody } from '../../../components/quests/DailyBody'
import { QuestsHeader } from '../../../components/quests/Header'
import { SegmentedControl, type Segment } from '../../../components/quests/SegmentedControl'
import { SeasonBody } from '../../../components/quests/SeasonBody'
import { WeeklyBody } from '../../../components/quests/WeeklyBody'
import { haptic } from '../../../components/ui/haptics'
import { MOOD_PLAYS, useSheepMood } from '../../../hooks/use-sheep-mood'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useQuestState } from '../../../hooks/use-quest-state'
import { useSessionState } from '../../../hooks/use-session-state'
import { SESSION_FOR_QUEST } from '../../../lib/session-scripts'
import { markSeasonSeen, openCrate } from '../../../lib/quest-store'
import { DAILY_TOTAL, doneCount, type DailyQuestId } from '../../../lib/quests'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { qc } from '../../../theme/quests'

export { TabErrorBoundary as ErrorBoundary }

const SUBTITLE = [
  'Your flock grows with every quest.',
  'Slow and steady wins the pasture.',
  'A story you walk together.',
]
const MINT = qc.mint
const SKY_TOP = qc.skyTop

export default function Quests() {
  const u = useDesignScale()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const focused = useIsFocused()
  const real = useQuestState()
  const sessions = useSessionState()
  const reduceMotion = useReducedMotion()
  const [segment, setSegment] = useState<Segment>(0)
  const { mood, play } = useSheepMood('excited')
  useFonts({ Rubik_500Medium, Rubik_600SemiBold, Rubik_700Bold, Rubik_800ExtraBold_Italic })

  // The main sheep starts excited, then settles.
  useEffect(() => play(MOOD_PLAYS.season), [play])

  // A quest finished in a session (or the Bible, or a day question) is shown a moment after the user is back on this tab,
  // so the card ticks over and the sheep reacts in front of them. The fifth celebrates.
  const [shownDone, setShownDone] = useState(real.done)
  useEffect(() => {
    if (!focused || shownDone === real.done) return
    const gained = real.done.some((id) => !shownDone.includes(id))
    const t = setTimeout(() => setShownDone(real.done), gained && !reduceMotion ? 650 : 0)
    return () => clearTimeout(t)
  }, [focused, real.done, shownDone, reduceMotion])
  const state = useMemo(
    () => (shownDone === real.done ? real : { ...real, done: shownDone }),
    [real, shownDone],
  )
  const n = doneCount(state)
  const seen = useRef(n)
  useEffect(() => {
    if (!focused) return
    if (n > seen.current) play(n >= DAILY_TOTAL ? MOOD_PLAYS.celebrate : MOOD_PLAYS.quest)
    seen.current = n
  }, [focused, n, play])

  const onSegment = useCallback(
    (s: Segment) => {
      setSegment(s)
      play(s === 2 ? MOOD_PLAYS.season : MOOD_PLAYS.segment)
      if (s === 2) markSeasonSeen()
    },
    [play],
  )

  const onClaim = useCallback(
    (tier: number) => {
      if (openCrate(tier) == null) return // locked or already opened: a double tap never pays twice
      haptic.success()
      play(MOOD_PLAYS.celebrate)
    },
    [play],
  )

  // A quest card opens its guided session; a done quest only makes the sheep happy.
  const onOpenQuest = useCallback(
    (id: DailyQuestId) => {
      haptic.tap()
      if (state.done.includes(id)) return play(MOOD_PLAYS.segment)
      router.push({ pathname: '/session', params: { id: SESSION_FOR_QUEST[id] } })
    },
    [router, state.done, play],
  )

  const now = new Date() // read each render: the season countdown refreshes with every state change or tab switch

  return (
    <View style={{ flex: 1, backgroundColor: MINT }}>
      {focused && <StatusBar style="light" />}
      <ScrollView
        contentContainerStyle={{ height: insets.top + 580 * u }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: insets.top, backgroundColor: SKY_TOP }} />
        <View style={{ flex: 1 }}>
          <QuestsHeader mood={mood} subtitle={SUBTITLE[segment]} />
          {/* Panel: the mint sheet over the bottom of the sky. */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 160 * u,
              bottom: 0,
              borderTopLeftRadius: 16 * u,
              borderTopRightRadius: 16 * u,
              backgroundColor: MINT,
            }}
          />
          <SegmentedControl value={segment} onChange={onSegment} seasonDot={!state.seasonSeen} />
          {segment === 0 && (
            <DailyBody
              state={state}
              resume={sessions.progress}
              onClaim={onClaim}
              onOpenQuest={onOpenQuest}
              onOpenCircle={() => router.navigate('/circle')}
            />
          )}
          {segment === 1 && <WeeklyBody state={state} />}
          {segment === 2 && (
            <SeasonBody state={state} now={now} onViewEvent={() => router.push('/season-event')} />
          )}
        </View>
      </ScrollView>
    </View>
  )
}
