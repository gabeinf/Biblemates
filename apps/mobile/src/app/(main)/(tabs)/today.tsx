import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router'
import { useReducedMotion } from 'react-native-reanimated'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold } from '@expo-google-fonts/rubik/800ExtraBold'
import { useCircleStudy, useMyCircle } from '../../../hooks/queries'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useSheepMood } from '../../../hooks/use-sheep-mood'
import { useReadingView } from '../../../hooks/use-reading-state'
import { useSessionState } from '../../../hooks/use-session-state'
import { useTodayState } from '../../../hooks/use-today-state'
import { todaysReading } from '../../../lib/reading-state'
import { currentDay } from '../../../lib/study-day'
import {
  PATH,
  WEATHER,
  goalMoodPlay,
  type GoalKey,
  goalsFor,
  stepFor,
  weatherMoodPlay,
} from '../../../lib/today-goals'
import { markGoalDone, pickWeather, setReadTarget } from '../../../lib/today-store'
import { clearWelcome, useWelcome } from '../../../lib/welcome-store'
import { Say } from '../../../components/onboarding/Say'
import { SESSION_FOR_GOAL, stepCount } from '../../../lib/session-scripts'
import { setTabBarTint } from '../../../lib/tab-bar'
import { HomeSkeleton } from '../../../components/Skeleton'
import { TabError, TabErrorBoundary } from '../../../components/TabError'
import { Box } from '../../../components/quests/parts'
import { GoalCard, GoalsHeader } from '../../../components/today/Goals'
import { HeartStrip } from '../../../components/today/HeartStrip'
import { MenuBars } from '../../../components/today/icons'
import { PathCard } from '../../../components/today/PathCard'
import { Scene } from '../../../components/today/Scene'
import { haptic } from '../../../components/ui/haptics'
import { LambView } from '../../../components/ui/LambView'
import { tc } from '../../../theme/today'

export { TabErrorBoundary as ErrorBoundary }

const GOAL_TOPS = [408, 462, 516]
const WELCOME_MS = 9000

export default function Today() {
  const u = useDesignScale()
  const router = useRouter()
  const focused = useIsFocused()
  // A player who has not made or joined a circle yet still has Today: the study day just isn't there.
  const circle = useMyCircle().data
  const cs = useCircleStudy(circle?.id)
  const state = useTodayState()
  const sessions = useSessionState()
  const reduceMotion = useReducedMotion()
  const { mood, play } = useSheepMood('idle')
  const [fontsReady, fontError] = useFonts({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
    Rubik_800ExtraBold,
  })

  // This screen's tab bar colors (reference: green bar, dark green labels).
  useFocusEffect(
    useCallback(() => {
      setTabBarTint({ bg: tc.tabBar, label: tc.tabLabel, active: tc.tabPill })
      return () => setTabBarTint(null)
    }, []),
  )

  // The active reading plan's passage is today's read goal; without one (or once the plan is finished) it is the circle's study day.
  const studyDay = cs.data ? currentDay(cs.data) : undefined
  const plan = todaysReading(useReadingView(), new Date())
  const planBook = plan?.passage?.bookId
  const planChapter = plan?.passage?.chapter
  const planMinutes = plan?.plan.minutes
  const reading = useMemo(
    () =>
      planBook && planChapter && planMinutes
        ? { book_id: planBook, chapter: planChapter, read_minutes: planMinutes }
        : studyDay,
    [planBook, planChapter, planMinutes, studyDay],
  )
  const goals = useMemo(() => goalsFor(reading), [reading])
  // The Bible reader finishes the read goal when it shows today's reading.
  useEffect(() => {
    setReadTarget(reading ? { book_id: reading.book_id, chapter: reading.chapter } : null)
  }, [reading])

  // What the rows and the path show. A goal finished in a session (or the reader) is shown a moment after you are back on
  // this tab, so the path walks one stop and the sheep reacts in front of you instead of behind the session screen.
  const [shown, setShown] = useState<GoalKey[]>(state.done)
  useEffect(() => {
    if (!focused || shown === state.done) return
    const gained = state.done.some((k) => !shown.includes(k))
    const t = setTimeout(() => setShown(state.done), gained && !reduceMotion ? 650 : 0)
    return () => clearTimeout(t)
  }, [focused, state.done, shown, reduceMotion])

  const doneCount = goals.filter((g) => shown.includes(g.key)).length
  const step = stepFor(doneCount, goals.length)

  // A goal finished (here or in the Bible reader): the sheep reacts when the user is on this tab.
  const seen = useRef(doneCount)
  useEffect(() => {
    if (!focused) return
    if (doneCount > seen.current) play(goalMoodPlay(step))
    seen.current = doneCount
  }, [focused, doneCount, step, play])

  // Just signed up: the lesson already earned the first goal, and the sheep says hello for a few seconds.
  const welcome = useWelcome()
  useEffect(() => {
    if (!welcome) return
    markGoalDone('read')
    const t = setTimeout(clearWelcome, WELCOME_MS)
    return () => clearTimeout(t)
  }, [welcome])

  // The weather message replaces the path message until the next goal change.
  const [picked, setPicked] = useState<{ k: number; at: number } | null>(null)
  const weatherMsg = picked && picked.at === doneCount ? picked.k : null

  // A goal opens its guided session; a done goal only makes the sheep happy.
  const onGoal = (key: GoalKey) => {
    haptic.tap()
    if (shown.includes(key)) return play([{ mood: 'happy', ms: 1400 }])
    router.push({ pathname: '/session', params: { id: SESSION_FOR_GOAL[key] } })
  }
  const onWeather = (k: number) => {
    pickWeather(k)
    setPicked({ k, at: doneCount })
    haptic.tap()
    play(weatherMoodPlay(k))
  }

  if (cs.isError && cs.data === undefined) return <TabError onRetry={() => cs.refetch()} />
  // Text is measured once: laying it out before Rubik is ready clips the first words, so wait for the font.
  if ((circle && cs.isPending) || (!fontsReady && !fontError)) return <HomeSkeleton />

  return (
    <View style={{ flex: 1, backgroundColor: tc.meadow }}>
      {focused && <StatusBar style="light" />}
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ height: 647 * u }}
        testID="today-screen"
      >
        <Box x={0} y={0}>
          <Scene width={299 * u} height={647 * u} />
        </Box>
        <Box testID="menu" x={10} y={58}>
          <Pressable
            onPress={() => router.push('/profile')}
            hitSlop={12 * u}
            accessibilityRole="button"
            accessibilityLabel="Menu"
          >
            <MenuBars width={23 * u} height={17 * u} />
          </Pressable>
        </Box>
        {welcome && (
          // The bubble sits on its bottom edge, so a longer line grows upward and never over the sheep.
          <Box x={40} y={30} w={219} h={70} style={{ justifyContent: 'flex-end' }}>
            <Say
              line={`Day 1, ${welcome.name}. Welcome to the flock! Your first goal is already done.`}
              tail="down"
              center
            />
          </Box>
        )}
        <Box testID="sheep-main" x={82} y={102} w={135} h={130}>
          <LambView view="front" size={135 * u} mood={mood} />
        </Box>
        <Box x={12} y={236} rise={0}>
          <PathCard
            step={step}
            message={weatherMsg !== null ? WEATHER[weatherMsg].message : PATH[step].message}
            doneCount={doneCount}
            total={goals.length}
          />
        </Box>
        <Box x={12} y={346} rise={2}>
          <HeartStrip weather={state.weather} onPick={onWeather} />
        </Box>
        <Box x={19} y={387} rise={2}>
          <GoalsHeader total={goals.length} done={doneCount} />
        </Box>
        {goals.map((g, i) => (
          <Box key={g.key} x={12} y={GOAL_TOPS[i]} rise={3 + i}>
            <GoalCard
              goal={g}
              done={shown.includes(g.key)}
              part={sessions.progress[SESSION_FOR_GOAL[g.key]]}
              steps={stepCount(SESSION_FOR_GOAL[g.key])}
              onPress={() => onGoal(g.key)}
            />
          </Box>
        ))}
      </ScrollView>
    </View>
  )
}
