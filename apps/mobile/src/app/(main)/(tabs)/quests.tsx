import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import { useIsFocused, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useReducedMotion } from 'react-native-reanimated'
import { TabErrorBoundary } from '../../../components/TabError'
import { TabScreen, useBodyHeight } from '../../../components/TabScreen'
import { TabStatusBar } from '../../../components/TabStatusBar'
import { DailyBody, Harvest } from '../../../components/quests/DailyBody'
import { QuestsHeader } from '../../../components/quests/Header'
import { SegmentedControl, type Segment } from '../../../components/quests/SegmentedControl'
import { SeasonBody, SeasonNote } from '../../../components/quests/SeasonBody'
import {
  LINE,
  roadPlan,
  SeasonGoal,
  SeasonLine,
  SeasonRoad,
} from '../../../components/quests/SeasonRoad'
import { WeeklyBody } from '../../../components/quests/WeeklyBody'
import { haptic } from '../../../components/ui/haptics'
import { MOOD_PLAYS, useSheepMood } from '../../../hooks/use-sheep-mood'
import { useContent, useQuestState } from '../../../hooks/use-quest-state'
import { useCollect } from '../../../hooks/use-season'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useSessionState } from '../../../hooks/use-session-state'
import { now as clockNow } from '../../../lib/clock'
import { SESSION_FOR_QUEST } from '../../../lib/session-scripts'
import { lastDay } from '../../../lib/content'
import { openCrate } from '../../../lib/quest-store'
import { doneCount, inSeason, questTotal, type DailyQuestId } from '../../../lib/quests'
import { getRewards, IN_BAG } from '../../../lib/rewards'
import {
  collectable,
  roadLook,
  running,
  seasonWords,
  startsIn,
  useSeason,
} from '../../../lib/season'
import { qc } from '../../../theme/quests'

export { TabErrorBoundary as ErrorBoundary }

const NOTE_MS = 4000
const HEADER = 190
/** The three tabs, reference px. */
const TABS = 46
/** The season's time left counts minutes. */
const TICK_MS = 30_000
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
  // so the card ticks over and the sheep reacts in front of them. The last celebrates.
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
  const tonight = lastDay(useContent(), real.day)
  const n = doneCount(state)
  const total = questTotal(state)
  const seen = useRef(n)
  useEffect(() => {
    if (!focused) return
    if (n > seen.current) play(n >= total ? MOOD_PLAYS.celebrate : MOOD_PLAYS.quest)
    seen.current = n
  }, [focused, n, total, play])

  const onSegment = useCallback(
    (s: Segment) => {
      setSegment(s)
      play(s === 2 ? MOOD_PLAYS.season : MOOD_PLAYS.segment)
    },
    [play],
  )
  // `/quests?tab=season`, used once: coming back later finds the segment the player left.
  const navigation = useNavigation()
  const asked = useLocalSearchParams<{ tab?: string }>().tab === 'season'
  const [took, setTook] = useState(false)
  if (asked !== took) {
    setTook(asked)
    if (asked) setSegment(2)
  }
  useEffect(() => {
    if (asked) navigation.setParams({ tab: undefined } as never)
  }, [asked, navigation])

  // What was just opened or collected, for a moment, on the segment it belongs to.
  const [note, setNote] = useState<{ on: Segment; text: string } | null>(null)
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(t)
  }, [note])
  const onClaim = useCallback(
    (tier: number) => {
      if (!openCrate(tier)) return // locked or already opened: a double tap never pays twice
      haptic.success()
      const rewards = getRewards()
      if (rewards) setNote({ on: 0, text: `${rewards.crate.words}. ${IN_BAG}` })
      play(MOOD_PLAYS.celebrate)
    },
    [play],
  )

  // A quest card opens its guided session; a done quest only makes the sheep happy.
  const onOpenQuest = useCallback(
    (id: DailyQuestId) => {
      haptic.tap()
      if (state.done.includes(id)) return play(MOOD_PLAYS.segment)
      router.navigate({ pathname: '/session', params: { id: SESSION_FOR_QUEST[id] } })
    },
    [router, state.done, play],
  )

  const [, tick] = useState(0)
  useEffect(() => {
    if (!focused || segment !== 2) return
    const t = setInterval(() => tick((x) => x + 1), TICK_MS)
    return () => clearInterval(t)
  }, [focused, segment])
  const now = clockNow() // read each render
  const walk = useSeason()
  const on = running(walk, now)
  const season = on?.season
  const road = segment === 2 && on ? { season: on.season, state: on } : null
  const soon = startsIn(walk, now)
  const collect = useCollect()
  const onCollect = async (stop: number) => {
    if (!season) return
    haptic.tap()
    const ok = await collect(season, stop)
    if (ok === null) return // a double tap
    const gift = season.rewards[stop - 1]
    const text = ok
      ? `${seasonWords(gift)}. ${gift.wear ? 'In your closet' : IN_BAG}`
      : 'That did not go through. Tap to try again.'
    setNote({ on: 2, text })
    AccessibilityInfo.announceForAccessibility(text)
    if (!ok) return haptic.warning()
    haptic.success()
    play(MOOD_PLAYS.celebrate)
  }
  // the old card, on a server that has no seasons yet, keeps the page's own color
  const card = !walk && inSeason(now)
  const look = segment === 2 && !card ? roadLook(season ?? walk?.next) : null
  const bodyHeight = useBodyHeight(HEADER, TABS + LINE)
  const plan = road && roadPlan(road.season, road.state.days, bodyHeight, u)
  const toTop = useRef<() => void>(null)
  const said = note?.on === segment ? note.text : null

  return (
    <>
      <TabStatusBar focused={focused} style="light" />
      <TabScreen
        headerHeight={HEADER}
        statusColor={qc.skyTop}
        panelColor={look ? look.bg : qc.mint}
        fade={!!look}
        toTop={toTop}
        header={
          <QuestsHeader
            mood={mood}
            subtitle={SUBTITLE[segment]}
            note={segment === 0 ? `New quests ${tonight ? 'tonight' : 'tomorrow'}` : undefined}
          />
        }
        page={segment}
        start={plan?.top}
        pinned={
          <>
            <View style={{ height: TABS * u }}>
              <SegmentedControl
                y={12}
                value={segment}
                onChange={onSegment}
                seasonDot={collectable(walk, now) > 0}
                {...(look && {
                  track: qc.seasonTrack,
                  colors: { off: qc.white, on: qc.segTextOn },
                })}
              />
            </View>
            {segment === 0 && <Harvest state={state} onClaim={onClaim} note={said} />}
            {road && (
              <SeasonLine {...road} now={now} note={said} onPress={() => toTop.current?.()} />
            )}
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
        {road && plan && (
          <>
            <SeasonGoal {...road} now={now} />
            <SeasonRoad {...road} plan={plan} onCollect={onCollect} />
            <View style={{ height: plan.end, justifyContent: 'center' }}>
              {soon && <SeasonNote text={soon} />}
            </View>
          </>
        )}
        {segment === 2 && !road && <SeasonBody state={state} now={now} card={card} soon={soon} />}
      </TabScreen>
    </>
  )
}
