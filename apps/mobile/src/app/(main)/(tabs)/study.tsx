import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { useIsFocused, useRouter } from 'expo-router'
import { useFonts } from 'expo-font'
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { TabErrorBoundary } from '../../../components/TabError'
import { TabScreen } from '../../../components/TabScreen'
import { TabStatusBar } from '../../../components/TabStatusBar'
import { BIBLE_LIST, BibleBody } from '../../../components/study/BibleBody'
import { PlansBody } from '../../../components/study/PlansBody'
import { StudyHeader, StudySheep } from '../../../components/study/StudyHeader'
import { BrowseSheet, ChapterSheet, ProfileSheet } from '../../../components/study/Sheets'
import { SegmentedControl } from '../../../components/quests/SegmentedControl'
import { useMembers, useMyCircle, usePrefs } from '../../../hooks/queries'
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
  const router = useRouter()
  const focused = useIsFocused()
  const [fontsReady, fontError] = useFonts({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
    Rubik_800ExtraBold_Italic,
  })
  const u = useDesignScale()
  const [segment, setSegment] = useState(0)
  const [bibleList, setBibleList] = useState(BIBLE_LIST)
  const [profile, setProfile] = useState(false)
  const [browse, setBrowse] = useState(false)
  const [chapterBook, setChapterBook] = useState<string | null>(null)
  const { mood, play } = useSheepMood('curious', 'curious')
  const state = useReadingState()
  const view = useReadingView()
  const stats = useStudyStats()
  const starter = usePlanStarter()
  const members = useMembers(useMyCircle().data?.id)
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
      <TabStatusBar focused={focused} style="dark" />
      <TabScreen
        headerHeight={190}
        statusColor={sc.statusBar}
        panelColor={sc.panel}
        header={<StudyHeader streak={stats.streak} seeds={stats.seeds} onProfile={onProfile} />}
        front={<StudySheep mood={mood} />}
        page={segment}
        hasInput
        pinned={
          <View style={{ height: 46 * u }}>
            <SegmentedControl
              id="seg"
              y={12}
              value={segment}
              onChange={onSegment}
              names={['Plans', 'Bible']}
              colors={{ off: sc.segOff, on: sc.segOn }}
            />
          </View>
        }
      >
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
            list={bibleList}
            onList={setBibleList}
            recent={state.recent}
            lastBook={lastBook}
            onOpenBook={(id) => (getBook(id).chapters === 1 ? open(id, 1) : setChapterBook(id))}
            onOpenVerse={(book, chapter, verse) => open(book, chapter, { verse })}
          />
        )}
      </TabScreen>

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
