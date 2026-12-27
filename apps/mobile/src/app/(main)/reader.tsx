import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
  type GestureResponderEvent,
  type ScrollViewInstance,
} from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TabErrorBoundary } from '../../components/TabError'
import { Box, Slab, Txt, rubik } from '../../components/quests/parts'
import { Back, DoneMark } from '../../components/study/icons'
import { NoteSheet } from '../../components/study/NoteSheet'
import { BottomSheet, GreenButton, Toast, useToast } from '../../components/study/parts'
import { ReadingGift } from '../../components/study/ReadingGift'
import { TranslationSheet } from '../../components/study/TranslationSheet'
import { VerseMarks } from '../../components/study/VerseMarks'
import { haptic } from '../../components/ui/haptics'
import { useBookmarks, useToggleBookmark } from '../../hooks/queries'
import { useDesignScale } from '../../hooks/use-design-scale'
import { usePassageRead } from '../../hooks/use-passage-read'
import { useReadingState, useReadingView } from '../../hooks/use-reading-state'
import { getBook, nextChapter, prevChapter } from '../../constants/books'
import { now as clockNow } from '../../lib/clock'
import { getChapterText } from '../../lib/bible-text'
import { passageLabel } from '../../lib/plans'
import { useTranslation } from '../../lib/reader-prefs'
import {
  HAIR,
  LEFT_OUT,
  placeVerses,
  selectionLabel,
  shareText,
  sup,
  toggleVerse,
  type Line,
} from '../../lib/reader-verses'
import {
  readingDone,
  todaysReading,
  verseKey,
  viewOf,
  type TextSize,
} from '../../lib/reading-state'
import {
  chooseTextSize,
  finishReading,
  getReadingState,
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
/** A finger that moved further than this was scrolling, not picking a verse. */
const STILL = 8
/** A whole number from a route param; anything else ("2.5", "abc", nothing) is 0. A bad link must never reach the outbox. */
const int = (s: string | undefined) => (s && /^\d{1,3}$/.test(s) ? Number(s) : 0)

const chapterLabel = (bookId: string, chapter: number) => passageLabel({ bookId, chapter })

/** One verse in the flowing text. Memoized: a tap in Psalm 119 redraws one of 176. */
const VerseText = memo(function VerseText({
  n,
  text,
  translation,
  highlighted,
  noted,
  selected,
  size,
  onPick,
}: {
  n: number
  text: string
  translation: string
  highlighted: boolean
  noted: boolean
  selected: boolean
  /** Of the number, in points. */
  size: number
  onPick: (n: number) => void
}) {
  const number = (
    <Text style={{ fontFamily: rubik[700], fontSize: size, color: sc.verseNum }}>{sup(n)}</Text>
  )
  if (!text)
    return (
      <Text
        testID={`verse-${n}`}
        accessibilityLabel={`Verse ${n} is not in the ${translation.toUpperCase()}.`}
      >
        {number}
        {HAIR}
        {LEFT_OUT}
      </Text>
    )
  return (
    <Text
      testID={`verse-${n}`}
      onPress={() => onPick(n)}
      suppressHighlighting // iOS draws its own gray otherwise
      accessibilityRole={Platform.OS === 'web' ? 'link' : 'button'}
      accessibilityLabel={`Verse ${n}${highlighted ? ', highlighted' : ''}${noted ? ', has a note' : ''}. ${text}`}
      accessibilityState={{ selected }}
      style={{
        textDecorationLine: selected ? 'underline' : 'none',
        textDecorationColor: qc.gold,
      }}
    >
      {number}
      {HAIR}
      {text}
    </Text>
  )
})

const TOOL = { hitSlop: 8, accessibilityRole: 'button' } as const

/**
 * The Reader: one chapter, tap verses to highlight, note, share or copy them. Reading it finishes it
 * (hooks/use-passage-read.ts); the time spent brings gifts (ReadingGift). No tab bar.
 */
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
  const state = useReadingState()
  const view = useReadingView()
  const toast = useToast()
  const translation = useTranslation()
  const [sizeSheet, setSizeSheet] = useState(false)
  const [picker, setPicker] = useState(false)
  const [noting, setNoting] = useState<readonly number[] | null>(null)
  const [lines, setLines] = useState<readonly Line[]>([])
  const scroll = useRef<ScrollViewInstance>(null)
  const now = clockNow() // read each render: a reader left open past midnight moves to the new day

  // without a passage: the chapter opened last
  const [last] = useState(() => (getReadingState().recent[0] ?? 'PSA:1').split(':'))
  const bookId =
    params.book && /^[0-9A-Z]{3}$/.test(params.book) ? params.book : params.book ? 'PSA' : last[0]
  const book = useMemo(() => {
    try {
      return getBook(bookId)
    } catch {
      return null
    }
  }, [bookId])
  const chapter = Math.min(
    Math.max(int(params.chapter ?? (params.book ? '' : last[1])) || 1, 1),
    book?.chapters ?? 1,
  )
  const vs = int(params.vs)
  const ve = int(params.ve)
  const verses = useMemo(() => {
    const all = book ? getChapterText(bookId, chapter, translation) : []
    return vs ? all.filter((v) => v.verse >= vs && v.verse <= ve) : all
  }, [book, bookId, chapter, translation, vs, ve])
  const title = book
    ? passageLabel({ bookId, chapter, verseStart: vs || undefined, verseEnd: ve || undefined })
    : ''

  // A link may open the reader at a verse; another passage starts with nothing selected.
  const passage = `${bookId}:${chapter}${vs ? `:${vs}-${ve}` : ''}`
  const place = `${passage}/${params.verse ?? ''}`
  const [from, setFrom] = useState('')
  const [picked, setPicked] = useState<readonly number[]>([])
  if (place !== from) {
    setFrom(place)
    setPicked(int(params.verse) ? [int(params.verse)] : [])
  }
  const chosen = verses.filter((v) => v.text && picked.includes(v.verse))
  const selected = chosen.map((v) => v.verse)

  useEffect(() => {
    if (book) openedChapter(bookId, chapter)
  }, [book, bookId, chapter])

  const jumped = useRef('')
  // A search result opens at its verse: jump to roughly where it sits (verses flow as one paragraph, so by text length).
  const onContent = useCallback(
    (_w: number, h: number) => {
      const target = int(params.verse)
      if (!target || !verses.length || jumped.current === place) return
      jumped.current = place // once: another text size or translation stays where the reader is
      const before = verses.filter((v) => v.verse < target).reduce((n, v) => n + v.text.length, 0)
      const total = verses.reduce((n, v) => n + v.text.length, 0)
      scroll.current?.scrollTo({ y: Math.max(0, (before / total) * h - 40 * u), animated: false })
    },
    [params.verse, verses, u, place],
  )

  const t = todaysReading(view, now)
  const planChip =
    t?.day && t.passage?.bookId === bookId && t.passage.chapter === chapter
      ? `${t.plan.title} · Day ${t.day}`
      : null
  const done = !!book && readingDone(view, bookId, chapter, now)
  const hasHighlight = Object.keys(view.highlights).length > 0
  const [fs, lh] = SIZES[state.textSize]
  const prev = book ? prevChapter(bookId, chapter) : null
  const next = book ? nextChapter(bookId, chapter) : null

  const go = (to: { bookId: string; chapter: number } | null) => {
    if (!to) return
    router.setParams({
      book: to.bookId,
      chapter: String(to.chapter),
      verse: undefined,
      vs: undefined,
      ve: undefined,
    })
  }
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/study'))

  // A swipe or a scroll never picks a verse: only a finger that stayed where it was.
  const touch = useRef({ x: 0, y: 0, moved: false })
  const onTouchStart = ({ nativeEvent: e }: GestureResponderEvent) => {
    touch.current = { x: e.pageX, y: e.pageY, moved: false }
  }
  const onTouchMove = ({ nativeEvent: e }: GestureResponderEvent) => {
    const t = touch.current
    if (Math.hypot(e.pageX - t.x, e.pageY - t.y) > STILL) t.moved = true
  }
  // Once the press has been decided: a keyboard or a screen reader picks without a touch.
  const onTouchEnd = () => {
    const t = touch.current
    setTimeout(() => (t.moved = false), 100)
  }
  const onPick = useCallback((n: number) => {
    if (!touch.current.moved) setPicked((sel) => toggleVerse(sel, n))
  }, [])
  const clear = () => {
    if (!touch.current.moved) setPicked([])
  }

  const label = book ? chapterLabel(bookId, chapter) : ''
  const colorOf = (n: number) => view.highlights[verseKey(bookId, chapter, n)]
  const noteOf = (n: number) => view.notes[verseKey(bookId, chapter, n)]
  /** The color all of them have. */
  const color = selected.every((n) => colorOf(n) === colorOf(selected[0])) && colorOf(selected[0])
  const onColor = (c: string) => {
    haptic.tap()
    highlightVerse(bookId, chapter, selected, color === c ? null : c)
  }
  const bookmarks = useBookmarks().data
  const toggleBookmark = useToggleBookmark()
  const isMarked = (n: number) =>
    !!bookmarks?.some((b) => b.book_id === bookId && b.chapter === chapter && b.verse === n)
  const allMarked = selected.every(isMarked)
  const onBookmark = () => {
    haptic.tap()
    toggleBookmark.mutate({
      bookId,
      chapter,
      verses: selected.filter((n) => isMarked(n) === allMarked),
      on: !allMarked,
    })
  }
  const onShare = async () => {
    try {
      await Share.share({ message: shareText(label, chosen, translation) })
    } catch {
      // the user closed the sheet, or this device cannot share
    }
  }
  const onCopy = async () => {
    const ok = await Clipboard.setStringAsync(shareText(label, chosen, translation)).catch(
      () => false,
    )
    toast.show(ok ? 'Copied' : 'Couldn’t copy')
  }

  const words = useMemo(() => verses.reduce((n, v) => n + v.text.split(' ').length, 0), [verses])
  // Quietly: the check beside the title is all there is to see.
  const reading = usePassageRead(passage, words, () => {
    if (readingDone(viewOf(getReadingState()), bookId, chapter, clockNow())) return
    const r = finishReading(bookId, chapter)
    questEvents.chapterRead(bookId, chapter)
    // Finishing today's reading finishes the Read goal, and with it the Read guided session.
    if (!r.finished) todayEvents.chapterRead(bookId, chapter)
    else if (completeTodayGoal('read')) readFinishedInStudy()
  })

  const base = useMemo(
    () => ({ fontFamily: rubik[400], fontSize: fs * u, lineHeight: lh * u, color: sc.verse }),
    [fs, lh, u],
  )
  const num = 12 * u
  /** The text as it is drawn, for the shapes behind it. */
  const runs = useMemo(
    () =>
      placeVerses(verses).flatMap((v) => [
        { text: v.lead, style: { fontFamily: rubik[700], fontSize: num } },
        { text: v.rest },
      ]),
    [verses, num],
  )
  const marks = placeVerses(verses).flatMap(({ verse, range }) => {
    const color = colorOf(verse) ?? (selected.includes(verse) ? sc.selectedVerse : null)
    return color ? [{ verse, range, color }] : []
  })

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

  // Several verses share one note. Where they have different ones, all of them are in the field, so none is lost.
  const noteText = [...new Set((noting ?? []).map(noteOf).filter(Boolean))].join('\n\n')

  return (
    <View style={{ flex: 1, backgroundColor: sc.cream }} testID="reader-screen">
      <StatusBar style="dark" />
      <View style={{ height: insets.top }} />
      <View
        style={{ flex: 1 }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <Pressable
          testID="reader-outside"
          accessible={false}
          focusable={false}
          onPress={clear}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
        />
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
        <Box
          x={46}
          y={20}
          w={163}
          rise={0}
          pointerEvents="none"
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 5 * u,
          }}
        >
          <Txt
            testID="reader-title"
            size={14}
            weight={700}
            color={qc.text}
            accessibilityRole="header"
            numberOfLines={1}
            fit
            style={{ flexShrink: 1 }}
          >
            {title}
          </Txt>
          {done && (
            <View
              testID="reader-read"
              accessible
              accessibilityRole="image"
              accessibilityLabel="Read today"
            >
              <DoneMark size={13 * u} />
            </View>
          )}
        </Box>
        <Box x={213} y={18} h={22} rise={0}>
          <Pressable
            testID="reader-translation"
            onPress={() => setPicker(true)}
            accessibilityRole="button"
            accessibilityLabel={`Translation, ${translation.toUpperCase()}`}
            hitSlop={{ top: 8 * u, bottom: 8 * u, left: 4 * u, right: 4 * u }}
          >
            <Slab w={36} h={22} radius={11} bg={qc.white} edge={sc.edge14} lift={2}>
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Txt size={9} weight={700} color={sc.indigo}>
                  {translation.toUpperCase()}
                </Txt>
              </View>
            </Slab>
          </Pressable>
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
          key={passage} // another passage starts at its top
          ref={scroll}
          {...reading.scroll}
          testID="reader-text"
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={onContent}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: (planChip ? 72 : 60) * u,
            bottom: 0,
          }}
        >
          <Pressable
            accessible={false}
            focusable={false}
            onPress={clear}
            style={{
              paddingHorizontal: 22 * u,
              paddingTop: 12 * u,
              paddingBottom: 110 * u + insets.bottom, // the toolbar's room
              gap: 14 * u,
            }}
          >
            <View
              {...reading.text}
              testID="reader-body"
              style={{ minHeight: 352 * u }} // the hint and the chapter links sit where the reference puts them on a short chapter
            >
              <VerseMarks marks={marks} runs={runs} lines={lines} style={base} width={255 * u} />
              <Text
                style={base}
                testID="reader-passage"
                onTextLayout={(e) => setLines(e.nativeEvent.lines)}
              >
                {verses.map((v) => (
                  <Fragment key={v.verse}>
                    <VerseText
                      n={v.verse}
                      text={v.text}
                      translation={translation}
                      highlighted={!!colorOf(v.verse)}
                      noted={!!noteOf(v.verse)}
                      selected={selected.includes(v.verse)}
                      size={num}
                      onPick={onPick}
                    />{' '}
                  </Fragment>
                ))}
              </Text>
            </View>
            {/* The pill keeps its room once hidden, so the chapter links do not jump when the toolbar opens. */}
            <View
              testID="reader-hint"
              style={{
                height: 34 * u,
                borderRadius: 12 * u,
                backgroundColor: !selected.length && !hasHighlight ? qc.white : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {!selected.length && !hasHighlight && (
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
          </Pressable>
        </ScrollView>

        {selected.length > 0 && (
          <View
            testID="verse-actions"
            style={{
              position: 'absolute',
              left: 16 * u,
              right: 16 * u,
              bottom: Math.max(insets.bottom, 12 * u),
              borderRadius: 18 * u,
              backgroundColor: sc.toast,
              paddingHorizontal: 14 * u,
              paddingVertical: 10 * u,
              gap: 9 * u,
              zIndex: 5,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u }}>
              <Txt
                testID="verse-selection"
                accessibilityLiveRegion="polite"
                size={11}
                weight={700}
                color={qc.white}
                numberOfLines={1}
                style={{ flex: 1 }}
              >
                {selectionLabel(label, selected)}
              </Txt>
              {bookmarks && (
                <Pressable
                  testID="verse-bookmark"
                  onPress={onBookmark}
                  accessibilityLabel="Bookmark"
                  accessibilityState={{ selected: allMarked }}
                  {...TOOL}
                >
                  <Txt size={10} weight={600} color={allMarked ? qc.gold : qc.white}>
                    {allMarked ? 'Bookmarked' : 'Bookmark'}
                  </Txt>
                </Pressable>
              )}
              <Pressable
                testID="verse-clear"
                onPress={() => setPicked([])}
                accessibilityLabel="Clear selection"
                {...TOOL}
                hitSlop={{ top: 12 * u, bottom: 12 * u, right: 12 * u, left: 0 }}
                style={{ paddingLeft: 12 * u }}
              >
                <Txt size={15} weight={500} color={qc.white} lineHeight={16}>
                  ×
                </Txt>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
              {sc.highlights.map((c) => (
                <Pressable
                  key={c}
                  testID={`color-${c.slice(1)}`}
                  onPress={() => onColor(c)}
                  accessibilityRole="button"
                  accessibilityLabel={`Highlight ${c}`}
                  accessibilityState={{ selected: color === c }}
                  hitSlop={5 * u}
                  style={{
                    width: 18 * u,
                    height: 18 * u,
                    borderRadius: 9 * u,
                    backgroundColor: c,
                    borderWidth: 1.5 * u,
                    borderColor: sc.actionRing,
                    outlineWidth: color === c ? 2 * u : 0,
                    outlineStyle: 'solid',
                    outlineColor: qc.white,
                    outlineOffset: 1.5 * u,
                  }}
                />
              ))}
              <View style={{ width: 1, height: 16 * u, backgroundColor: sc.actionDivider }} />
              <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
                {(
                  [
                    ['Note', () => setNoting(selected)],
                    ['Share', onShare],
                    ['Copy', onCopy],
                  ] as const
                ).map(([name, onPress]) => (
                  <Pressable
                    key={name}
                    testID={`verse-${name.toLowerCase()}`}
                    onPress={onPress}
                    accessibilityLabel={name}
                    {...TOOL}
                  >
                    <Txt size={10} weight={600} color={qc.white}>
                      {name}
                    </Txt>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        )}

        <ReadingGift busy={selected.length > 0 || sizeSheet || picker || !!noting} />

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

      <TranslationSheet visible={picker} onClose={() => setPicker(false)} />

      <NoteSheet
        key={noting?.join() ?? 'closed'}
        title={noting && selectionLabel(label, noting)}
        place={{ book: bookId, chapter, verses: noting ?? [] }}
        initial={noteText}
        onClose={() => setNoting(null)}
        onSave={(text) => {
          if (noting) noteVerse(bookId, chapter, noting, text)
          setNoting(null)
          toast.show(text.trim() ? 'Note saved' : 'Note deleted')
        }}
      />
    </View>
  )
}
