import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { setTabBarHidden } from '../../lib/tab-bar'
import Ionicons from '@expo/vector-icons/Ionicons'
import {
  useBookmarks,
  useChapter,
  useChapterReflections,
  useCircle,
  useCircleStudy,
  useCompletions,
  useMarkDayComplete,
  useReadingPosition,
  useSharedStreak,
  useToggleBookmark,
} from '../../hooks/queries'
import { useUserId } from '../../hooks/use-auth-context'
import { useReadingView } from '../../hooks/use-reading-state'
import { verseKey } from '../../lib/reading-state'
import { highlightVerse } from '../../lib/reading-store'
import { getBook, nextChapter, prevChapter } from '../../constants/books'
import { saveReadingPosition } from '../../services/annotations'
import { currentDay, isDayDone } from '../../lib/study-day'
import BookPicker from '../../components/bible/BookPicker'
import VerseActionSheet from '../../components/bible/VerseActionSheet'
import { TabError } from '../../components/TabError'
import { haptic } from '../../components/ui/haptics'
import { VersesSkeleton } from '../../components/Skeleton'
import { useLeave } from '../../hooks/use-leave'
import { showCelebration } from '../../lib/celebrations'
import { questEvents } from '../../lib/quest-events'
import { errorText } from '../../lib/time-limit'
import { todayEvents } from '../../lib/today-events'
import { getLastPosition, setLastTranslation, useTranslation } from '../../lib/reader-prefs'
import type { BibleVerse, PassageRef } from '../../types/bible'
import {
  colors,
  highlightColors,
  radii,
  spacing,
  typography,
  type HighlightColor,
} from '../../theme/tokens'

export default function Bible() {
  const router = useRouter()
  const leave = useLeave('/study')
  const userId = useUserId()
  const circle = useCircle()
  const params = useLocalSearchParams<{ book?: string; chapter?: string; verse?: string }>()
  const savedPosition = useReadingPosition()
  const shared = useSharedStreak().data

  const translation = useTranslation()
  // Open instantly on the on-device last position (its chapter was prefetched
  // during the splash); fall back to the server copy on a new device.
  const [picked, setPos] = useState<PassageRef | null>(getLastPosition)
  const [selected, setSelected] = useState<BibleVerse | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const listRef = useRef<FlatList<BibleVerse>>(null)

  // Deep-link from Home/Study wins; otherwise resume where the user left off.
  const link =
    params.book && params.chapter ? `${params.book}/${params.chapter}/${params.verse ?? ''}` : ''
  const [seenLink, setSeenLink] = useState('')
  if (link && link !== seenLink) {
    setSeenLink(link)
    setPos({
      bookId: params.book!,
      chapter: Number(params.chapter),
      verseStart: params.verse ? Number(params.verse) : null,
    })
  }
  const saved = savedPosition.data
  // memoized: pos is an effect dependency below, a fresh object each render would re-save forever
  const savedBook = saved?.book_id
  const savedChapter = saved?.chapter
  const pos = useMemo<PassageRef | null>(
    () =>
      picked ??
      (savedPosition.isPending
        ? null
        : savedBook
          ? { bookId: savedBook, chapter: savedChapter! }
          : { bookId: 'JHN', chapter: 1 }),
    [picked, savedPosition.isPending, savedBook, savedChapter],
  )

  const bookId = pos?.bookId ?? 'JHN'
  const chapterNum = pos?.chapter ?? 1

  const chapter = useChapter(translation, bookId, chapterNum)
  // Quests: a chapter that loaded was read ("Read Luke 2", weekly "Read the Word").
  const chapterLoaded = chapter.isSuccess && pos != null // not the default chapter shown while the saved position loads
  useEffect(() => {
    if (chapterLoaded) {
      questEvents.chapterRead(bookId, chapterNum)
      todayEvents.chapterRead(bookId, chapterNum)
    }
  }, [chapterLoaded, bookId, chapterNum])
  // The Reader's store: a color shows on tap, and the last one survives offline and a relaunch.
  const { highlights } = useReadingView()
  const reflections = useChapterReflections(circle.id, bookId, chapterNum)
  const bookmarks = useBookmarks()
  const toggleBookmark = useToggleBookmark()

  // Is this chapter today's shared reading?
  const cs = useCircleStudy(circle.id)
  const completions = useCompletions(cs.data?.id)
  const markDone = useMarkDayComplete(cs.data?.id ?? '')
  const today = cs.data ? currentDay(cs.data) : undefined
  const isTodaysReading = !!today && today.book_id === bookId && today.chapter === chapterNum
  const doneToday = !!today && isDayDone(completions.data ?? [], userId, today.day_number)

  useEffect(() => {
    // the place could not be read: John 1 is a stand-in, and must not take the place of the real one
    if (!pos || (!picked && savedPosition.isError)) return
    saveReadingPosition({ book_id: bookId, chapter: chapterNum, translation })
  }, [bookId, chapterNum, translation, pos, picked, savedPosition.isError])

  // Scroll to a requested verse once the chapter is loaded.
  useEffect(() => {
    const v = pos?.verseStart
    if (!v || !chapter.data) return
    const idx = chapter.data.verses.findIndex((x) => x.verse === v)
    if (idx > 0)
      setTimeout(
        () => listRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.2 }),
        250,
      )
  }, [chapter.data, pos?.verseStart])

  const circleCountByVerse = useMemo(() => {
    const m = new Map<number, number>()
    for (const r of reflections.data ?? []) {
      if (r.verse && r.visibility === 'circle' && r.user_id !== userId)
        m.set(r.verse, (m.get(r.verse) ?? 0) + 1)
    }
    return m
  }, [reflections.data, userId])
  const myNoteVerses = useMemo(
    () =>
      new Set(
        (reflections.data ?? [])
          .filter((r) => r.user_id === userId && r.verse)
          .map((r) => r.verse!),
      ),
    [reflections.data, userId],
  )
  const isBookmarked = (v: number) =>
    (bookmarks.data ?? []).some(
      (b) => b.book_id === bookId && b.chapter === chapterNum && b.verse === v,
    )

  // Tab bar: tuck it away while reading forward; only a deliberate, quick swipe
  // back (not slow re-reading) brings it back. Always shown near the top/end.
  const lastScroll = useRef({ y: 0, t: 0 })
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    const y = contentOffset.y
    const t = e.timeStamp || Date.now()
    const dy = y - lastScroll.current.y
    const dt = Math.max(t - lastScroll.current.t, 1)
    lastScroll.current = { y, t }
    if (selected) return

    const nearTop = y < 80
    const nearEnd = y + layoutMeasurement.height >= contentSize.height - 40
    if (nearTop || nearEnd) setTabBarHidden(false)
    else if (dy > 4) setTabBarHidden(true)
    else if (dy < 0 && -dy / dt > SHOW_TAB_BAR_VELOCITY) setTabBarHidden(false)
  }

  // Keep the bar out of the way of the verse footer.
  useEffect(() => {
    if (selected) setTabBarHidden(true)
  }, [selected])

  // Never leave the bar hidden for other tabs.
  useFocusEffect(useCallback(() => () => setTabBarHidden(false), []))

  const go = (ref: PassageRef | null) => {
    if (!ref) return
    setTabBarHidden(false)
    setPos(ref)
    listRef.current?.scrollToOffset({ offset: 0, animated: false })
  }

  const openReflect = (visibility: 'private' | 'circle') => {
    if (!selected) return
    const v = selected
    setSelected(null)
    router.navigate({
      pathname: '/reflect',
      params: {
        mode: 'verse',
        visibility,
        book: v.bookId,
        chapter: String(v.chapter),
        verse: String(v.verse),
      },
    })
  }

  const back = (
    <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Back" hitSlop={12}>
      <Ionicons name="chevron-back" size={24} color={colors.Gold} />
    </Pressable>
  )

  if (!pos)
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.toolbar}>{back}</View>
        <VersesSkeleton />
      </SafeAreaView>
    )

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.toolbar}>
        {back}
        <Pressable
          accessibilityRole="button"
          onPress={() => setPickerOpen(true)}
          style={styles.refButton}
        >
          <Text style={styles.refText}>
            {getBook(bookId).name} {chapterNum}
          </Text>
          <Ionicons name="chevron-down" size={16} color={colors.Ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setPickerOpen(true)}
          style={styles.translationPill}
        >
          <Text style={styles.translationText}>{translation.toUpperCase()}</Text>
        </Pressable>
      </View>

      {chapter.isPending ? (
        <VersesSkeleton />
      ) : chapter.isError ? (
        <TabError onRetry={() => void chapter.refetch()} />
      ) : (
        <FlatList
          ref={listRef}
          data={chapter.data.verses}
          keyExtractor={(v) => String(v.verse)}
          contentContainerStyle={[styles.content, selected && { paddingBottom: 200 }]}
          extraData={selected}
          contentInsetAdjustmentBehavior="automatic"
          onScroll={onScroll}
          scrollEventThrottle={16}
          onScrollToIndexFailed={() => {}}
          ListHeaderComponent={
            <Text style={styles.chapterTitle}>{`${getBook(bookId).name} ${chapterNum}`}</Text>
          }
          renderItem={({ item }) => {
            const hl = highlights[verseKey(bookId, chapterNum, item.verse)] as HighlightColor | undefined
            const count = circleCountByVerse.get(item.verse)
            const isSelected = selected?.verse === item.verse
            return (
              <View>
                <Pressable
                  onPress={() => setSelected(isSelected ? null : item)}
                  style={[
                    styles.verse,
                    hl && { backgroundColor: highlightColors[hl] ?? highlightColors.gold },
                  ]}
                >
                  <Text style={styles.verseText}>
                    <Text style={styles.verseNum}>{item.verse} </Text>
                    <Text style={isSelected && styles.verseSelected}>{item.text}</Text>
                    {myNoteVerses.has(item.verse) ? <Text style={styles.noteMark}> ✎</Text> : null}
                  </Text>
                </Pressable>
                {count ? (
                  <Pressable
                    style={styles.indicator}
                    onPress={() =>
                      router.navigate({
                        pathname: '/verse-reflections',
                        params: {
                          book: bookId,
                          chapter: String(chapterNum),
                          verse: String(item.verse),
                        },
                      })
                    }
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={14} color={colors.Gold} />
                    <Text style={styles.indicatorText}>
                      {count} circle reflection{count === 1 ? '' : 's'} on this verse
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )
          }}
          ListFooterComponent={
            <View style={{ gap: spacing.lg, marginTop: spacing.lg }}>
              {isTodaysReading && !doneToday && (
                <Pressable
                  style={styles.doneBanner}
                  onPress={() =>
                    markDone.mutate(today!.day_number, {
                      // the shared streak has its own moment, once back on a tab (use-moments.ts)
                      onSuccess: () =>
                        shared === null ? showCelebration(router, 'checkin') : haptic.success(),
                      onError: (e) => Alert.alert('Couldn’t save your day', errorText(e)),
                    })
                  }
                >
                  <Ionicons name="checkmark-circle-outline" size={20} color={colors.surface} />
                  <Text style={styles.doneBannerText}>Mark Day {today!.day_number} as read</Text>
                </Pressable>
              )}
              {isTodaysReading && doneToday && (
                <Pressable style={styles.nextStep} onPress={() => router.navigate('/study')}>
                  <Text style={styles.nextStepText}>
                    Read · Reflect · Share → Continue in Study
                  </Text>
                </Pressable>
              )}
              <View style={styles.navRow}>
                <Pressable
                  onPress={() => go(prevChapter(bookId, chapterNum))}
                  hitSlop={12}
                  style={styles.navButton}
                >
                  <Ionicons name="chevron-back" size={18} color={colors.Gold} />
                  <Text style={styles.navText}>Previous</Text>
                </Pressable>
                <Pressable
                  onPress={() => go(nextChapter(bookId, chapterNum))}
                  hitSlop={12}
                  style={styles.navButton}
                >
                  <Text style={styles.navText}>Next</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.Gold} />
                </Pressable>
              </View>
              <Text style={styles.copyright}>
                {chapter.data.translation.toUpperCase()} · Public domain
              </Text>
            </View>
          }
        />
      )}

      <BookPicker
        visible={pickerOpen}
        translation={translation}
        onClose={() => setPickerOpen(false)}
        onSelect={go}
        onTranslation={setLastTranslation}
      />

      <VerseActionSheet
        verse={selected}
        highlight={selected ? highlights[verseKey(bookId, chapterNum, selected.verse)] : undefined}
        bookmarked={selected ? isBookmarked(selected.verse) : false}
        circleReflectionCount={selected ? (circleCountByVerse.get(selected.verse) ?? 0) : 0}
        onClose={() => setSelected(null)}
        onHighlight={(color) => {
          if (selected) highlightVerse(bookId, chapterNum, selected!.verse, color)
          setSelected(null)
        }}
        onBookmark={() => {
          if (selected)
            toggleBookmark.mutate({
              bookId,
              chapter: chapterNum,
              verse: selected.verse,
              on: !isBookmarked(selected.verse),
            })
          setSelected(null)
        }}
        onPrivateNote={() => openReflect('private')}
        onShare={() => openReflect('circle')}
        onViewReflections={() => {
          const v = selected
          setSelected(null)
          if (v)
            router.navigate({
              pathname: '/verse-reflections',
              params: { book: bookId, chapter: String(chapterNum), verse: String(v.verse) },
            })
        }}
      />
    </SafeAreaView>
  )
}

/** px/ms of upward scroll needed to reveal the tab bar — slow re-reading stays below this. */
const SHOW_TAB_BAR_VELOCITY = 1.2

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  refButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  refText: { fontFamily: typography.fontFamily.body, fontSize: 17, color: colors.Ink },
  translationPill: {
    borderWidth: 1,
    borderColor: colors.Gold,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  translationText: { fontFamily: typography.fontFamily.body, fontSize: 12, color: colors.Gold },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  chapterTitle: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.title,
    color: colors.Ink,
    marginBottom: spacing.md,
  },
  verse: {
    borderRadius: radii.xs,
    paddingHorizontal: spacing.xxs,
    paddingVertical: 2,
    marginHorizontal: -spacing.xxs,
  },
  verseSelected: {
    textDecorationLine: 'underline',
    textDecorationColor: colors.Gold,
    textDecorationStyle: 'solid',
  },
  verseText: {
    fontFamily: typography.fontFamily.body,
    fontSize: 18,
    lineHeight: 30,
    color: colors.Ink,
  },
  verseNum: { fontSize: 11, color: colors.Gold },
  noteMark: { fontSize: 13, color: colors.Gold },
  indicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.xxs,
    paddingLeft: spacing.md,
  },
  indicatorText: { fontFamily: typography.fontFamily.bodyItalic, fontSize: 13, color: colors.Gold },
  doneBanner: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.Gold,
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  doneBannerText: { fontFamily: typography.fontFamily.body, color: colors.surface, fontSize: 16 },
  nextStep: {
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.goldSoft,
  },
  nextStepText: { fontFamily: typography.fontFamily.body, color: colors.Gold },
  navRow: { flexDirection: 'row', justifyContent: 'space-between' },
  navButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  navText: { fontFamily: typography.fontFamily.body, color: colors.Gold, fontSize: 15 },
  copyright: {
    textAlign: 'center',
    fontFamily: typography.fontFamily.body,
    fontSize: 11,
    color: colors.muted,
  },
})
