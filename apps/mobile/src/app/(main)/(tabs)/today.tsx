import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, View, useWindowDimensions } from 'react-native'
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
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
import { TabScreen, useTighten } from '../../../components/TabScreen'
import { TabStatusBar } from '../../../components/TabStatusBar'
import { Box, MAX_TEXT_SCALE, Rise } from '../../../components/quests/parts'
import { GoalCard, GoalsHeader } from '../../../components/today/Goals'
import { HeartStrip } from '../../../components/today/HeartStrip'
import { Hanger, MenuBars } from '../../../components/today/icons'
import { PathCard } from '../../../components/today/PathCard'
import { Scene } from '../../../components/today/Scene'
import { haptic } from '../../../components/ui/haptics'
import { LambView } from '../../../components/ui/LambView'
import { tc } from '../../../theme/today'
import { colors } from '../../../theme/tokens'

export { TabErrorBoundary as ErrorBoundary }

const WELCOME_MS = 9000
/** Reference px: the scene with the sheep, then the pinned rows (path 104, heart 34, goals line 21, gaps 13). */
const HEADER = 236
const STILL = HEADER + 172
/** The closet button, in points: 44 to the finger. */
const HANGER = 40

export default function Today() {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  const tight = useTighten(STILL * u, 84)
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

  // On a short phone the still part takes the empty sky above the sheep: art and sheep move up together, and the sheep
  // is a little smaller. While it says welcome it leaves room for three lines (68) below the status bar; larger text
  // makes the lines both taller and more.
  const textScale = Math.max(1, Math.min(fontScale, MAX_TEXT_SCALE))
  const bubble = 68 * textScale * textScale
  const underBubble = Math.max(60, (232 - tight - insets.top / u - bubble) * (135 / 130))
  const sheep = Math.min(135 - tight * 0.25, welcome ? underBubble : 135)
  const sheepTop = 232 - tight - sheep * (130 / 135)
  const menuTop = Math.max(insets.top / u + 6, 58 - tight)

  return (
    <View style={{ flex: 1 }} testID="today-screen">
      <TabStatusBar focused={focused} style="light" />
      <TabScreen
        headerHeight={HEADER - tight}
        panelColor={tc.meadow}
        scene={
          <View style={{ marginTop: -tight * u }}>
            <Scene width={299 * u} height={647 * u} />
          </View>
        }
        header={
          <>
            <Box testID="menu" x={10} y={menuTop}>
              <Pressable
                onPress={() => router.push('/profile')}
                hitSlop={12 * u}
                accessibilityRole="button"
                accessibilityLabel="Menu"
              >
                <MenuBars width={23 * u} height={17 * u} />
              </Pressable>
            </Box>
            <Pressable
              testID="closet"
              onPress={() => {
                if (!focused) return // a second tap while the pasture opens
                haptic.tap()
                router.navigate({ pathname: '/pasture', params: { open: 'closet' } })
              }}
              hitSlop={2}
              accessibilityRole="button"
              accessibilityLabel="Closet"
              style={({ pressed }) => ({
                position: 'absolute',
                right: 10 * u,
                // its middle is the middle of the menu's bars, but never under the clock
                top: Math.max(insets.top, (menuTop + 17 / 2) * u - HANGER / 2),
                width: HANGER,
                height: HANGER,
                borderRadius: HANGER / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: tc.white,
                boxShadow: `0 2px 0 ${tc.goalEdge}`,
                transform: [{ scale: pressed ? 0.94 : 1 }],
              })}
            >
              <Hanger size={24} color={colors.Ink} />
            </Pressable>
            {welcome && (
              // The bubble sits on its bottom edge, so a longer line grows upward and never over the sheep. It ends
              // before the top right corner, which is kept free for a 40 pt round button.
              <Box x={45} y={sheepTop - 72} w={209} h={70} style={{ justifyContent: 'flex-end' }}>
                <Say
                  line={`Day 1, ${welcome.name}. Welcome to the flock! Your first goal is already done.`}
                  tail="down"
                  center
                />
              </Box>
            )}
            <Box
              testID="sheep-main"
              x={149.5 - sheep / 2}
              y={sheepTop}
              w={sheep}
              h={sheep * (130 / 135)}
            >
              <LambView view="front" look="mine" size={sheep * u} mood={mood} />
            </Box>
          </>
        }
        pinned={
          <View style={{ marginHorizontal: 12 * u }}>
            <Rise index={0}>
              <PathCard
                step={step}
                message={weatherMsg !== null ? WEATHER[weatherMsg].message : PATH[step].message}
                doneCount={doneCount}
                total={goals.length}
              />
            </Rise>
            <Rise index={2} style={{ marginTop: 6 * u }}>
              <HeartStrip weather={state.weather} onPick={onWeather} />
            </Rise>
            <Rise index={2} style={{ marginTop: 7 * u, marginLeft: 7 * u, minHeight: 21 * u }}>
              <GoalsHeader total={goals.length} done={doneCount} />
            </Rise>
          </View>
        }
      >
        <View style={{ marginHorizontal: 12 * u, gap: 4 * u }}>
          {goals.map((g, i) => (
            <Rise key={g.key} index={3 + i}>
              <GoalCard
                goal={g}
                done={shown.includes(g.key)}
                part={sessions.progress[SESSION_FOR_GOAL[g.key]]}
                steps={stepCount(SESSION_FOR_GOAL[g.key])}
                onPress={() => onGoal(g.key)}
              />
            </Rise>
          ))}
        </View>
      </TabScreen>
    </View>
  )
}
