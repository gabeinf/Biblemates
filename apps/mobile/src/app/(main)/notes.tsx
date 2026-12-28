import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TabErrorBoundary, Waiting } from '../../components/TabError'
import { Box, Slab, Txt, rubik } from '../../components/quests/parts'
import { SegmentedControl } from '../../components/quests/SegmentedControl'
import { Back } from '../../components/study/icons'
import { NoteSheet } from '../../components/study/NoteSheet'
import { GreenButton } from '../../components/study/parts'
import { Reflections } from '../../components/study/Reflections'
import { SoftScroll } from '../../components/ui/SoftScroll'
import { BOOKS, getBook } from '../../constants/books'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useBookmarks, useReflections, useToggleBookmark } from '../../hooks/queries'
import { useLeave } from '../../hooks/use-leave'
import { useReadingState, useReadingStatus, useReadingView } from '../../hooks/use-reading-state'
import { getChapterText } from '../../lib/bible-text'
import { passageLabel } from '../../lib/plans'
import { useTranslation } from '../../lib/reader-prefs'
import { verseKey } from '../../lib/reading-state'
import { highlightVerse, noteVerse, retryReading } from '../../lib/reading-store'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

export { TabErrorBoundary as ErrorBoundary }

const UNDO_MS = 6000
/** The tabs, as `?tab=` names them. */
const TABS = ['notes', 'highlights', 'bookmarks', 'reflections']
const REMOVED = ['Note deleted', 'Highlight removed', 'Bookmark removed']

type Kept = {
  key: string
  book: string
  chapter: number
  verse: number
  ref: string
  text: string
  color?: string
  note?: string
  at: number
}

/** What you kept: notes, highlights and bookmarks, newest first and grouped by book, and the reflections. */
export default function Notes() {
  const u = useDesignScale()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const leave = useLeave('/study')
  const params = useLocalSearchParams<{ tab?: string }>()
  const [picked, setTab] = useState(Math.max(0, TABS.indexOf(params.tab ?? '')))
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [undo, setUndo] = useState<(Kept & { from: number }) | null>(null)
  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), UNDO_MS)
    return () => clearTimeout(t)
  }, [undo])

  const reflections = useReflections()
  // They are no longer written here, so the tab is only for who has some, or while that cannot be said.
  const none = reflections.data ? !reflections.data.length : !reflections.isError && picked !== 3
  const tab = none && picked === 3 ? 0 : picked
  const view = useReadingView()
  const state = useReadingState()
  const status = useReadingStatus()
  const translation = useTranslation()
  const bookmarks = useBookmarks()
  const toggleBookmark = useToggleBookmark()
  /** What this tab waits for; notes and highlights are on the device. */
  const asked = [undefined, undefined, bookmarks, reflections][tab]
  const notes = tab === 0

  const at: Record<string, number> = notes
    ? view.noteAt
    : tab === 1
      ? view.hlAt
      : Object.fromEntries(
          (bookmarks.data ?? []).map((b) => [
            verseKey(b.book_id, b.chapter, b.verse),
            Date.parse(b.created_at),
          ]),
        )
  const map = notes ? view.notes : tab === 1 ? view.highlights : at
  const items: Kept[] = (tab === 3 ? [] : Object.keys(map)).flatMap((key) => {
    const [book, c, v] = key.split(':')
    const chapter = Number(c)
    const verse = Number(v)
    if (!BOOKS.some((b) => b.id === book)) return []
    return [
      {
        key,
        book,
        chapter,
        verse,
        ref: `${passageLabel({ bookId: book, chapter })}:${verse}`,
        text: getChapterText(book, chapter, translation)[verse - 1]?.text ?? '',
        color: view.highlights[key],
        note: view.notes[key],
        at: at[key] ?? 0,
      },
    ]
  })
  const q = query.trim().toLowerCase()
  const found = items
    .filter((i) => !q || `${i.ref}\n${i.text}\n${i.note ?? ''}`.toLowerCase().includes(q))
    .sort((a, b) => b.at - a.at || b.chapter - a.chapter || b.verse - a.verse)
  // newest first: a book stands where its newest one does
  const books = [...new Set(found.map((i) => i.book))]

  const open = (i: Kept) =>
    router.navigate({
      pathname: '/reader',
      params: { book: i.book, chapter: String(i.chapter), verse: String(i.verse) },
    })
  const openBible = () => {
    const [book, chapter] = (state.recent[0] ?? 'JHN:1').split(':')
    router.navigate({ pathname: '/reader', params: { book, chapter } })
  }
  const remove = (i: Kept) => {
    setEditing(null)
    if (notes) noteVerse(i.book, i.chapter, i.verse, '')
    else if (tab === 1) highlightVerse(i.book, i.chapter, i.verse, null)
    else
      toggleBookmark.mutate(
        { bookId: i.book, chapter: i.chapter, verses: [i.verse], on: false },
        { onError: () => setUndo(null) }, // it is back already
      )
    setUndo({ ...i, from: tab })
  }
  const putBack = () => {
    if (!undo) return
    // with its old time, so it goes back to where it was
    const at = undo.at || undefined
    if (undo.from === 0) noteVerse(undo.book, undo.chapter, undo.verse, undo.note ?? '', at)
    else if (undo.from === 2)
      toggleBookmark.mutate({
        bookId: undo.book,
        chapter: undo.chapter,
        verses: [undo.verse],
        on: true,
        ...(undo.at && { at: new Date(undo.at).toISOString() }),
      })
    else highlightVerse(undo.book, undo.chapter, undo.verse, undo.color ?? null, at)
    setUndo(null)
  }
  const noting = notes ? items.find((i) => i.key === editing) : undefined

  return (
    <View style={{ flex: 1, backgroundColor: sc.cream }} testID="notes-screen">
      <StatusBar style="dark" />
      <View style={{ height: insets.top }} />
      <View style={{ height: 52 * u }}>
        <Box x={12} y={12}>
          <Slab
            w={30}
            h={30}
            radius={15}
            bg={qc.white}
            edge={sc.edge20}
            lift={2}
            onPress={leave}
            label="Back"
          >
            <Back size={14 * u} />
          </Slab>
        </Box>
        <Box x={52} y={18} w={195} style={{ alignItems: 'center' }}>
          <Txt size={14} weight={700} color={qc.text} accessibilityRole="header">
            Your study
          </Txt>
        </Box>
      </View>
      <View style={{ height: 40 * u }}>
        <SegmentedControl
          id="kept"
          y={4}
          value={tab}
          onChange={(t) => {
            setTab(t)
            setEditing(null)
          }}
          names={['Notes', 'Highlights', 'Bookmarks', ...(none ? [] : ['Reflections'])]}
          size={8.5}
          colors={{ off: sc.segOff, on: sc.segOn }}
        />
      </View>
      <TextInput
        testID="kept-search"
        value={query}
        onChangeText={setQuery}
        placeholder="Search"
        placeholderTextColor={sc.muted}
        accessibilityLabel="Search"
        autoCorrect={false}
        returnKeyType="search"
        style={{
          marginHorizontal: 12 * u,
          marginTop: 4 * u,
          height: 34 * u,
          borderRadius: 12 * u,
          backgroundColor: qc.white,
          paddingHorizontal: 12 * u,
          fontFamily: rubik[500],
          fontSize: Math.max(16, 12 * u),
          color: sc.verse,
        }}
      />
      {/* above the list, never behind the keyboard */}
      {undo && (
        <View
          testID="kept-undo"
          accessibilityLiveRegion="polite"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginHorizontal: 12 * u,
            marginTop: 8 * u,
            paddingHorizontal: 14 * u,
            borderRadius: 12 * u,
            backgroundColor: sc.toast,
          }}
        >
          <Txt size={10.5} weight={600} color={qc.white}>
            {REMOVED[undo.from]}
          </Txt>
          <Pressable
            onPress={putBack}
            accessibilityRole="button"
            accessibilityLabel="Undo"
            style={{
              minWidth: 44,
              minHeight: 44,
              alignItems: 'flex-end',
              justifyContent: 'center',
            }}
          >
            <Txt size={11} weight={700} color={qc.gold}>
              Undo
            </Txt>
          </Pressable>
        </View>
      )}
      <SoftScroll
        color={sc.cream}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          padding: 12 * u,
          paddingBottom: insets.bottom + 24 * u,
          gap: 8 * u,
        }}
      >
        {asked && !asked.data && <Waiting q={asked} />}
        {tab === 3 && reflections.data && <Reflections list={reflections.data} q={q} />}
        {!asked && !items.length && status === 'failed' && (
          <Center words="Couldn’t load." button="Try again" onPress={retryReading} />
        )}
        {tab !== 3 && !items.length && (asked ? asked.data : status === 'known') && (
          <Center
            words="Tap a verse while you read to save it here."
            button="Open the Bible"
            onPress={openBible}
          />
        )}
        {!!items.length && !found.length && <Center words="Nothing found." />}
        {books.map((book) => (
          <View key={book} style={{ gap: 8 * u }}>
            <Txt size={11} weight={700} color={sc.dim} accessibilityRole="header">
              {getBook(book).name}
            </Txt>
            {found
              .filter((i) => i.book === book)
              .map((i) => (
                <View
                  key={i.key}
                  testID={`kept-${i.key}`}
                  style={{ borderRadius: 14 * u, backgroundColor: qc.white, padding: 12 * u }}
                >
                  <Pressable
                    onPress={() => open(i)}
                    accessibilityRole="button"
                    accessibilityLabel={`${i.ref}. ${i.text}${i.note ? ` Note: ${i.note}` : ''}`}
                    style={{ gap: 5 * u }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}>
                      {i.color && (
                        <View
                          style={{
                            width: 10 * u,
                            height: 10 * u,
                            borderRadius: 5 * u,
                            backgroundColor: i.color,
                          }}
                        />
                      )}
                      <Txt size={10.5} weight={700} color={qc.text}>
                        {i.ref}
                      </Txt>
                    </View>
                    <Txt size={11} weight={400} color={sc.verse} lineHeight={16}>
                      {i.text}
                    </Txt>
                    {i.note && (
                      <Txt size={10.5} weight={600} color={sc.indigo} lineHeight={15}>
                        {i.note}
                      </Txt>
                    )}
                  </Pressable>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * u }}>
                    {tab === 1 &&
                      editing === i.key &&
                      sc.highlights.map((c) => (
                        <Pressable
                          key={c}
                          testID={`recolor-${c.slice(1)}`}
                          onPress={() => {
                            highlightVerse(i.book, i.chapter, i.verse, c)
                            setEditing(null)
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Highlight ${c}`}
                          accessibilityState={{ selected: i.color === c }}
                          hitSlop={8 * u}
                          style={{
                            width: 20 * u,
                            height: 20 * u,
                            borderRadius: 10 * u,
                            backgroundColor: c,
                            borderWidth: (i.color === c ? 2 : 0.5) * u,
                            borderColor: qc.gold,
                          }}
                        />
                      ))}
                    <View style={{ flexDirection: 'row', marginLeft: 'auto', gap: 8 * u }}>
                      {(
                        [
                          ...(tab === 2
                            ? []
                            : [
                                [
                                  'Edit',
                                  () => setEditing(editing === i.key ? null : i.key),
                                ] as const,
                              ]),
                          ['Delete', () => remove(i)],
                        ] as const
                      ).map(([name, onPress]) => (
                        <Pressable
                          key={name}
                          onPress={onPress}
                          accessibilityRole="button"
                          accessibilityLabel={`${name} ${i.ref}`}
                          style={{
                            minWidth: 44,
                            minHeight: 44,
                            alignItems: 'flex-end',
                            justifyContent: 'center',
                          }}
                        >
                          <Txt size={10} weight={700} color={sc.dim}>
                            {name}
                          </Txt>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>
              ))}
          </View>
        ))}
      </SoftScroll>
      <NoteSheet
        key={noting?.key ?? 'closed'}
        title={noting?.ref ?? null}
        place={{
          book: noting?.book ?? '',
          chapter: noting?.chapter ?? 0,
          verses: noting ? [noting.verse] : [],
        }}
        initial={noting?.note ?? ''}
        onClose={() => setEditing(null)}
        onSave={(text) => {
          if (noting && !text.trim()) remove(noting)
          else if (noting) noteVerse(noting.book, noting.chapter, noting.verse, text)
          setEditing(null)
        }}
      />
    </View>
  )
}

function Center({
  words,
  button,
  onPress,
}: {
  words: string
  button?: string
  onPress?: () => void
}) {
  const u = useDesignScale()
  return (
    <View style={{ alignItems: 'center', gap: 12 * u, paddingVertical: 40 * u }}>
      <Txt size={11} weight={600} color={sc.dim} style={{ textAlign: 'center' }}>
        {words}
      </Txt>
      {button && onPress && <GreenButton label={button} w={130} h={32} onPress={onPress} />}
    </View>
  )
}
