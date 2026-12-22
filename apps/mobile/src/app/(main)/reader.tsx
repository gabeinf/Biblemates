import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TabErrorBoundary } from '../../components/TabError'
import { Box, Slab, Txt, rubik } from '../../components/quests/parts'
import { Back } from '../../components/study/icons'
import { NoteSheet } from '../../components/study/NoteSheet'
import { BottomSheet, GreenButton, RewardPill, Toast, useToast } from '../../components/study/parts'
import { haptic } from '../../components/ui/haptics'
import { LambView } from '../../components/ui/LambView'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useReadingState, useReadingView } from '../../hooks/use-reading-state'
import { useSheepMood } from '../../hooks/use-sheep-mood'
import { getBook, nextChapter, prevChapter } from '../../constants/books'
import { getChapterText } from '../../lib/bible-text'
import { passageLabel, planShortName } from '../../lib/plans'
import { readingDone, todaysReading, verseKey, type TextSize } from '../../lib/reading-state'
import {
  chooseTextSize,
  finishReading,
  highlightVerse,
  noteVerse,
  openedChapter,
} from '../../lib/reading-store'
import { questEvents } from '../../lib/quest-events'
import { readFinishedInStudy } from '../../lib/session-events'
import { todayEvents } from '../../lib/today-events'
import { completeTodayGoal } from '../../lib/today-store'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

export { TabErrorBoundary as ErrorBoundary }

/** [font size, line height] in reference px for the three text sizes. */
const SIZES: readonly (readonly [number, number])[] = [
  [12, 18.5],
  [13.5, 21],
  [16, 25],
]
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const sup = (n: number) => [...String(n)].map((d) => SUP[+d]).join('')
const DOCK = 58
/** A whole number from a route param; anything else ("2.5", "abc", nothing) is 0. A bad link must never reach the outbox. */
const int = (s: string | undefined) => (s && /^\d{1,3}$/.test(s) ? Number(s) : 0)

const chapterLabel = (bookId: string, chapter: number) => passageLabel({ bookId, chapter })

/** The Reader: one chapter of the KJV, tap a verse to highlight, note or share it, "Done reading" for the seeds. No tab bar. */
export default function Reader() {
  const u = useDesignScale()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const params = useLocalSearchParams<{
    book?: string
    chapter?: string
    verse?: string
    vs?: string
    ve?: string
  }>()
  const [fontsReady, fontError] = useFonts({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
  })
  const state = useReadingState()
  const view = useReadingView()
  const toast = useToast()
  const { mood, play } = useSheepMood('thinking', 'thinking')
  const [selected, setSelected] = useState<number | null>(int(params.verse) || null)
  const [sizeSheet, setSizeSheet] = useState(false)
  const [noting, setNoting] = useState<number | null>(null)
  const scroll = useRef<ScrollViewInstance>(null)
  const now = new Date() // read each render: a reader left open past midnight moves to the new day

  const bookId = params.book && /^[0-9A-Z]{3}$/.test(params.book) ? params.book : 'PSA'
  const book = useMemo(() => {
    try {
      return getBook(bookId)
    } catch {
      return null
    }
  }, [bookId])
  const chapter = Math.min(Math.max(int(params.chapter) || 1, 1), book?.chapters ?? 1)
  const vs = int(params.vs)
  const ve = int(params.ve)
  const all = useMemo(() => (book ? getChapterText(bookId, chapter) : []), [book, bookId, chapter])
  const verses = vs ? all.filter((v) => v.verse >= vs && v.verse <= ve) : all
  const title = book
    ? passageLabel({ bookId, chapter, verseStart: vs || undefined, verseEnd: ve || undefined })
    : ''

  useEffect(() => {
    if (book) openedChapter(bookId, chapter)
  }, [book, bookId, chapter])

  // A search result opens at its verse: jump to roughly where it sits (verses flow as one paragraph, so by text length).
  const onContent = useCallback(
    (_w: number, h: number) => {
      const target = int(params.verse)
      if (!target || !verses.length) return
      const before = verses.filter((v) => v.verse < target).reduce((n, v) => n + v.text.length, 0)
      const total = verses.reduce((n, v) => n + v.text.length, 0)
      scroll.current?.scrollTo({ y: Math.max(0, (before / total) * h - 40 * u), animated: false })
    },
    [params.verse, verses, u],
  )

  const t = todaysReading(view, now)
  const planChip =
    t?.day && t.passage?.bookId === bookId && t.passage.chapter === chapter
      ? `${t.plan.title} · Day ${t.day}`
      : null
  const done = readingDone(view, bookId, chapter, now)
  const hasHighlight = Object.keys(view.highlights).length > 0
  const [fs, lh] = SIZES[state.textSize]
  const prev = book ? prevChapter(bookId, chapter) : null
  const next = book ? nextChapter(bookId, chapter) : null

  const go = (to: { bookId: string; chapter: number } | null) => {
    if (!to) return
    setSelected(null)
    router.setParams({
      book: to.bookId,
      chapter: String(to.chapter),
      verse: undefined,
      vs: undefined,
      ve: undefined,
    })
  }
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/study'))

  const select = (n: number) => {
    setSelected((s) => (s === n ? null : n))
    play([{ mood: 'curious', ms: 1500 }])
  }
  const colorOf = (n: number) => view.highlights[verseKey(bookId, chapter, n)]
  const onColor = (c: string) => {
    if (selected == null) return
    haptic.tap()
    highlightVerse(bookId, chapter, selected, colorOf(selected) === c ? null : c)
  }
  const verseRef = (n: number) => `${chapterLabel(bookId, chapter)}:${n}`
  const onShare = async () => {
    const v = all.find((x) => x.verse === selected)
    if (!v) return
    try {
      await Share.share({ message: `“${v.text}” ${verseRef(v.verse)} (KJV)` })
    } catch {
      // the user closed the sheet, or this device cannot share
    }
  }

  const onDone = () => {
    const r = finishReading(bookId, chapter)
    if (!r.paid && !r.finished) return // a double tap, a reopen: nothing more to pay
    haptic.success()
    questEvents.chapterRead(bookId, chapter)
    // Finishing today's reading finishes the Read goal, and with it the Read guided session.
    const goalDone = r.finished
      ? completeTodayGoal('read')
      : todayEvents.chapterRead(bookId, chapter)
    if (goalDone) readFinishedInStudy()
    const seeds = r.paid ? '+15 seeds. ' : ''
    toast.show(
      r.finished
        ? `${seeds}${planShortName(r.finished.plan)} day ${r.finished.day} is done`
        : `${seeds}${chapterLabel(bookId, chapter)} read`,
    )
    play([
      { mood: 'celebrate', ms: 2700 },
      { mood: 'proud', ms: 2700 },
    ])
  }

  if (!fontsReady && !fontError) return <View style={{ flex: 1, backgroundColor: sc.cream }} />
  if (!book)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: sc.cream,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12 * u,
        }}
      >
        <Txt size={12} weight={700} color={qc.text}>
          We couldn’t find that passage.
        </Txt>
        <GreenButton label="Back" w={80} h={30} onPress={back} />
      </View>
    )

  const dockH = DOCK * u + Math.max(insets.bottom, 26 * u)
  const noteVerseText = noting != null ? (view.notes[verseKey(bookId, chapter, noting)] ?? '') : ''

  return (
    <View style={{ flex: 1, backgroundColor: sc.cream }} testID="reader-screen">
      <StatusBar style="dark" />
      <View style={{ height: insets.top }} />
      <View style={{ flex: 1 }}>
        <Box x={12} y={14}>
          <Slab
            w={30}
            h={30}
            radius={15}
            bg={qc.white}
            edge={sc.edge20}
            lift={2}
            onPress={back}
            label="Back"
          >
            <Back size={14 * u} />
          </Slab>
        </Box>
        <Box x={0} y={20} w={299} rise={0} pointerEvents="none" style={{ alignItems: 'center' }}>
          <Txt
            testID="reader-title"
            size={14}
            weight={700}
            color={qc.text}
            accessibilityRole="header"
          >
            {title}
          </Txt>
        </Box>
        <Box x={213} y={18} h={22} rise={0}>
          <Slab w={36} h={22} radius={11} bg={qc.white} edge={sc.edge14} lift={2}>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Txt testID="reader-translation" size={9} weight={700} color={sc.indigo}>
                KJV
              </Txt>
            </View>
          </Slab>
        </Box>
        <Box x={257} y={14}>
          <Slab
            testID="reader-aa"
            w={30}
            h={30}
            radius={15}
            bg={qc.white}
            edge={sc.edge20}
            lift={2}
            onPress={() => setSizeSheet(true)}
            label="Text size"
          >
            <Txt size={11} weight={700} color={qc.text}>
              Aa
            </Txt>
          </Slab>
        </Box>
        {planChip && (
          <Box x={0} y={56} w={299} rise={1} pointerEvents="none" style={{ alignItems: 'center' }}>
            <Txt testID="reader-plan" size={9} weight={600} color={sc.indigo}>
              {planChip}
            </Txt>
          </Box>
        )}

        <ScrollView
          ref={scroll}
          testID="reader-text"
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={onContent}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: (planChip ? 72 : 60) * u,
            bottom: dockH,
          }}
          contentContainerStyle={{
            paddingHorizontal: 22 * u,
            paddingTop: 12 * u,
            paddingBottom: 110 * u,
            gap: 14 * u,
          }}
        >
          <Text
            style={{
              fontFamily: rubik[400],
              fontSize: fs * u,
              lineHeight: lh * u,
              color: sc.verse,
              minHeight: 352 * u, // the hint and the chapter links sit where the reference puts them on a short chapter
            }}
          >
            {verses.map((v) => {
              const c = colorOf(v.verse)
              const on = selected === v.verse
              return (
                <Text
                  // iOS can keep a nested Text's old background: a new color remounts it
                  key={`${v.verse}-${c}`}
                  testID={`verse-${v.verse}`}
                  onPress={() => select(v.verse)}
                  accessibilityRole={Platform.OS === 'web' ? 'link' : 'button'}
                  accessibilityLabel={`Verse ${v.verse}${c ? ', highlighted' : ''}${view.notes[verseKey(bookId, chapter, v.verse)] ? ', has a note' : ''}. ${v.text}`}
                  accessibilityState={{ selected: on }}
                  style={{
                    backgroundColor: c ?? (on ? sc.selectedVerse : undefined),
                    textDecorationLine: on ? 'underline' : 'none',
                    textDecorationColor: qc.gold,
                  }}
                >
                  <Text style={{ fontFamily: rubik[700], fontSize: 12 * u, color: sc.verseNum }}>
                    {sup(v.verse)}
                  </Text>
                  {'\u200A'}
                  {v.text}{' '}
                </Text>
              )
            })}
          </Text>
          {/* The pill keeps its room once hidden, so the chapter links do not jump when the toolbar opens. */}
          <View
            testID="reader-hint"
            style={{
              height: 34 * u,
              borderRadius: 12 * u,
              backgroundColor: selected == null && !hasHighlight ? qc.white : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {selected == null && !hasHighlight && (
              <Txt size={9.5} weight={600} color={sc.hint}>
                Tap a verse to highlight it
              </Txt>
            )}
          </View>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 * u }}
          >
            {prev ? (
              <Pressable
                testID="reader-prev"
                onPress={() => go(prev)}
                accessibilityRole="button"
                accessibilityLabel={`Previous: ${chapterLabel(prev.bookId, prev.chapter)}`}
                hitSlop={8 * u}
              >
                <Txt size={9.5} weight={700} color={sc.indigo}>
                  ‹ {chapterLabel(prev.bookId, prev.chapter)}
                </Txt>
              </Pressable>
            ) : (
              <View />
            )}
            {next ? (
              <Pressable
                testID="reader-next"
                onPress={() => go(next)}
                accessibilityRole="button"
                accessibilityLabel={`Next: ${chapterLabel(next.bookId, next.chapter)}`}
                hitSlop={8 * u}
              >
                <Txt size={9.5} weight={700} color={sc.indigo}>
                  {chapterLabel(next.bookId, next.chapter)} ›
                </Txt>
              </Pressable>
            ) : (
              <View />
            )}
          </View>
        </ScrollView>

        {selected != null && (
          <View
            testID="verse-actions"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: dockH + 47 * u,
              alignItems: 'center',
              zIndex: 5,
            }}
          >
            <View
              style={{
                height: 34 * u,
                borderRadius: 99,
                backgroundColor: sc.toast,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8 * u,
                paddingHorizontal: 14 * u,
              }}
            >
              {sc.highlights.map((c) => (
                <Pressable
                  key={c}
                  testID={`color-${c.slice(1)}`}
                  onPress={() => onColor(c)}
                  accessibilityRole="button"
                  accessibilityLabel={`Highlight ${c}`}
                  accessibilityState={{ selected: colorOf(selected) === c }}
                  hitSlop={6 * u}
                  style={{
                    width: 18 * u,
                    height: 18 * u,
                    borderRadius: 9 * u,
                    backgroundColor: c,
                    borderWidth: 1.5 * u,
                    borderColor: sc.actionRing,
                    outlineWidth: colorOf(selected) === c ? 2 * u : 0,
                    outlineStyle: 'solid',
                    outlineColor: qc.white,
                    outlineOffset: 1.5 * u,
                  }}
                />
              ))}
              <View style={{ width: 1, height: 16 * u, backgroundColor: sc.actionDivider }} />
              <Pressable
                testID="verse-note"
                onPress={() => setNoting(selected)}
                accessibilityRole="button"
                accessibilityLabel="Note"
                hitSlop={8 * u}
              >
                <Txt size={9.5} weight={600} color={qc.white}>
                  Note
                </Txt>
              </Pressable>
              <Pressable
                testID="verse-share"
                onPress={onShare}
                accessibilityRole="button"
                accessibilityLabel="Share"
                hitSlop={8 * u}
              >
                <Txt size={9.5} weight={600} color={qc.white}>
                  Share
                </Txt>
              </Pressable>
            </View>
          </View>
        )}

        <View
          testID="reader-dock"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: dockH,
            backgroundColor: sc.cream,
            borderTopWidth: 1,
            borderTopColor: sc.dock,
          }}
        >
          <Box x={16} y={5} w={62} h={60}>
            <LambView view="front" look="default" size={62 * u} mood={mood} />
          </Box>
          <Box x={84} y={18}>
            <GreenButton
              testID="reader-done"
              label={done ? 'Nice work. See you tomorrow' : 'Done reading'}
              w={200}
              h={40}
              size={11}
              done={done}
              onPress={onDone}
            >
              {done ? undefined : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * u }}>
                  <Txt size={11} weight={600} color={qc.white}>
                    Done reading
                  </Txt>
                  <RewardPill text="+15" iconAfter />
                </View>
              )}
            </GreenButton>
          </Box>
        </View>

        <Toast text={toast.text} visible={toast.visible} top={78} />
      </View>

      <BottomSheet
        visible={sizeSheet}
        onClose={() => setSizeSheet(false)}
        height={170}
        label="Text size"
        testID="size-sheet"
      >
        <Box x={16} y={24}>
          <Txt size={13} weight={700} color={qc.text}>
            Text size
          </Txt>
        </Box>
        <Box x={16} y={62} w={267} style={{ flexDirection: 'row', gap: 8 * u }}>
          {(['Small', 'Medium', 'Large'] as const).map((name, i) => (
            <Pressable
              key={name}
              testID={`size-${i}`}
              onPress={() => chooseTextSize(i as TextSize)}
              accessibilityRole="button"
              accessibilityLabel={name}
              accessibilityState={{ selected: state.textSize === i }}
              style={{ flex: 1 }}
            >
              <Slab
                w={(267 - 16) / 3}
                h={64}
                radius={14}
                bg={qc.white}
                edge={state.textSize === i ? qc.gold : qc.cardEdge}
                lift={state.textSize === i ? 3 : 2}
              >
                <View
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 * u }}
                >
                  <Txt size={SIZES[i][0] + 3} weight={700} color={qc.text}>
                    A
                  </Txt>
                  <Txt size={8.5} weight={600} color={sc.dim}>
                    {name}
                  </Txt>
                </View>
              </Slab>
            </Pressable>
          ))}
        </Box>
      </BottomSheet>

      <NoteSheet
        key={noting ?? 'closed'}
        title={noting != null ? verseRef(noting) : null}
        initial={noteVerseText}
        onClose={() => setNoting(null)}
        onSave={(text) => {
          if (noting != null) noteVerse(bookId, chapter, noting, text)
          setNoting(null)
          toast.show(text.trim() ? 'Note saved' : 'Note deleted')
        }}
      />
    </View>
  )
}
