import { Fragment, useCallback, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useIsFocused, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TabErrorBoundary } from '../../../components/TabError'
import { BibleBody } from '../../../components/study/BibleBody'
import { PlansBody } from '../../../components/study/PlansBody'
import { StudyHeader } from '../../../components/study/StudyHeader'
import { BrowseSheet, ChapterSheet, ProfileSheet } from '../../../components/study/Sheets'
import { SegmentedControl } from '../../../components/quests/SegmentedControl'
import { useCircle, useMembers, usePrefs } from '../../../hooks/queries'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { usePlanStarter } from '../../../hooks/use-plan-starter'
import { useReadingState, useReadingView } from '../../../hooks/use-reading-state'
import { useSheepMood } from '../../../hooks/use-sheep-mood'
import { useStudyStats } from '../../../hooks/use-study-stats'
import { getBook } from '../../../constants/books'
import { planDay, type Plan } from '../../../lib/plans'
import { activePlanId, todaysReading, viewOf } from '../../../lib/reading-state'
import { getReadingState } from '../../../lib/reading-store'
import { sc } from '../../../theme/study'

export { TabErrorBoundary as ErrorBoundary }

const hourLabel = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'am' : 'pm'}`

export default function Study() {
  const u = useDesignScale()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const focused = useIsFocused()
  const [fontsReady, fontError] = useFonts({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
    Rubik_800ExtraBold_Italic,
  })
  const [segment, setSegment] = useState(0)
  const [profile, setProfile] = useState(false)
  const [browse, setBrowse] = useState(false)
  const [chapterBook, setChapterBook] = useState<string | null>(null)
  const [bibleBottom, setBibleBottom] = useState(566)
  const { mood, play } = useSheepMood('curious', 'curious')
  const state = useReadingState()
  const view = useReadingView()
  const stats = useStudyStats()
  const starter = usePlanStarter()
  const circle = useCircle()
  const members = useMembers(circle.id)
  const prefs = usePrefs().data
  const now = new Date() // read each render: the day rolls over with the next state change or tab switch

  const open = useCallback(
    (book: string, chapter: number, extra?: { verse?: number; vs?: number; ve?: number }) =>
      router.push({
        pathname: '/reader',
        params: {
          book,
          chapter: String(chapter),
          ...(extra?.verse ? { verse: String(extra.verse) } : {}),
          ...(extra?.vs ? { vs: String(extra.vs), ve: String(extra.ve) } : {}),
        },
      }),
    [router],
  )
  const openPlanDay = useCallback(
    (plan: Plan, day: number) => {
      const p = planDay(plan, day)
      if (p) open(p.bookId, p.chapter, { vs: p.verseStart, ve: p.verseEnd })
    },
    [open],
  )
  const readToday = () => {
    const t = todaysReading(view, now)
    if (t?.day) openPlanDay(t.plan, t.day)
  }
  /** Starts a plan (asking first when another is active) and opens the day it is on. */
  const startAndRead = (plan: Plan) =>
    starter.request(plan, () => {
      setBrowse(false)
      // The start just changed the store, so read the fresh view rather than this render's.
      const t = todaysReading(viewOf(getReadingState()), now)
      if (t?.day && !t.doneToday) openPlanDay(t.plan, t.day)
    })

  const onSegment = (s: number) => {
    setSegment(s)
    play([{ mood: s === 0 ? 'happy' : 'curious', ms: 1700 }])
  }
  const onProfile = () => {
    setProfile(true)
    play([{ mood: 'happy', ms: 1700 }])
  }

  if (!fontsReady && !fontError) return <View style={{ flex: 1, backgroundColor: sc.panel }} />

  const lastBook = state.recent[0]?.split(':')[0] ?? null
  const done: Record<string, number> = {}
  for (const [id, p] of Object.entries(view.plans)) done[id] = p.completed.length

  return (
    <View style={{ flex: 1, backgroundColor: sc.panel }} testID="study-screen">
      {focused && <StatusBar style="dark" />}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ height: insets.top + (segment === 0 ? 566 : bibleBottom) * u }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: insets.top, backgroundColor: sc.statusBar }} />
        <View style={{ flex: 1 }}>
          <StudyHeader
            mood={mood}
            streak={stats.streak}
            seeds={stats.seeds}
            onProfile={onProfile}
          />
          <SegmentedControl
            id="seg"
            value={segment}
            onChange={onSegment}
            names={['Plans', 'Bible']}
            colors={{ off: sc.segOff, on: sc.segOn }}
          />
          <Fragment key={segment}>
            {segment === 0 ? (
              <PlansBody
                view={view}
                now={now}
                onRead={readToday}
                onStart={startAndRead}
                onOpenPlan={(id) => router.push({ pathname: '/plan', params: { id } })}
                onBrowse={() => setBrowse(true)}
              />
            ) : (
              <BibleBody
                recent={state.recent}
                lastBook={lastBook}
                onOpenBook={(id) => (getBook(id).chapters === 1 ? open(id, 1) : setChapterBook(id))}
                onOpenVerse={(book, chapter, verse) => open(book, chapter, { verse })}
                onBottom={setBibleBottom}
              />
            )}
          </Fragment>
        </View>
      </ScrollView>

      <ProfileSheet
        visible={profile}
        onClose={() => setProfile(false)}
        streak={stats.streak}
        seeds={stats.seeds}
        flock={members.data?.length ?? 1}
        chapters={view.chapters}
        reminder={prefs ? (prefs.daily_reminder ? hourLabel(prefs.reminder_hour) : 'Off') : ''}
        onGo={(to) => router.push(to)}
      />
      <BrowseSheet
        visible={browse}
        onClose={() => setBrowse(false)}
        activeId={activePlanId(view)}
        done={done}
        onOpen={(id) => {
          setBrowse(false)
          router.push({ pathname: '/plan', params: { id } })
        }}
        onStart={startAndRead}
      />
      <ChapterSheet
        bookId={chapterBook}
        onClose={() => setChapterBook(null)}
        onPick={(chapter) => {
          const book = chapterBook
          setChapterBook(null)
          if (book) open(book, chapter)
        }}
      />
      {starter.sheet}
    </View>
  )
}
