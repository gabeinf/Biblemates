import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import { useIsFocused, useRouter } from 'expo-router'
import { useReducedMotion } from 'react-native-reanimated'
import { TabErrorBoundary } from '../../../components/TabError'
import { TabScreen } from '../../../components/TabScreen'
import { TabStatusBar } from '../../../components/TabStatusBar'
import { DailyBody, Harvest } from '../../../components/quests/DailyBody'
import { QuestsHeader } from '../../../components/quests/Header'
import { SegmentedControl, type Segment } from '../../../components/quests/SegmentedControl'
import { SeasonBody } from '../../../components/quests/SeasonBody'
import { WeeklyBody } from '../../../components/quests/WeeklyBody'
import { haptic } from '../../../components/ui/haptics'
import { MOOD_PLAYS, useSheepMood } from '../../../hooks/use-sheep-mood'
import { useQuestState } from '../../../hooks/use-quest-state'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useSessionState } from '../../../hooks/use-session-state'
import { SESSION_FOR_QUEST } from '../../../lib/session-scripts'
import { markSeasonSeen, openCrate } from '../../../lib/quest-store'
import { DAILY_TOTAL, doneCount, type DailyQuestId } from '../../../lib/quests'
import { getRewards, getRewardState, IN_BAG } from '../../../lib/rewards'
import { qc } from '../../../theme/quests'

export { TabErrorBoundary as ErrorBoundary }

const NOTE_MS = 4000
const SUBTITLE = [
  'Your flock grows with every quest.',
  'Slow and steady wins the pasture.',
  'A story you walk together.',
]

export default function Quests() {
  const u = useDesignScale()
  const router = useRouter()
  const focused = useIsFocused()
  const real = useQuestState()
  const sessions = useSessionState()
  const reduceMotion = useReducedMotion()
  const [segment, setSegment] = useState<Segment>(0)
  const { mood, play } = useSheepMood('excited')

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

  // What the crate just opened held, for a moment.
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(t)
  }, [note])
  const onClaim = useCallback(
    (tier: number) => {
      if (openCrate(tier) == null) return // locked or already opened: a double tap never pays twice
      haptic.success()
      if (getRewardState().on) setNote(`${getRewards().crates[tier].words}. ${IN_BAG}`)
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
    <>
      <TabStatusBar focused={focused} style="light" />
      <TabScreen
        headerHeight={190}
        statusColor={qc.skyTop}
        panelColor={qc.mint}
        header={<QuestsHeader mood={mood} subtitle={SUBTITLE[segment]} />}
        page={segment}
        pinned={
          <>
            <View style={{ height: 46 * u }}>
              <SegmentedControl
                y={12}
                value={segment}
                onChange={onSegment}
                seasonDot={!state.seasonSeen}
              />
            </View>
            {segment === 0 && <Harvest state={state} onClaim={onClaim} note={note} />}
          </>
        }
      >
        {segment === 0 && (
          <DailyBody
            state={state}
            resume={sessions.progress}
            onOpenQuest={onOpenQuest}
            onOpenCircle={() => router.navigate('/circle')}
          />
        )}
        {segment === 1 && <WeeklyBody state={state} now={now} />}
        {segment === 2 && (
          <SeasonBody state={state} now={now} onViewEvent={() => router.push('/season-event')} />
        )}
      </TabScreen>
    </>
  )
}
