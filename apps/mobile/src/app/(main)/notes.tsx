import { useEffect, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TabErrorBoundary, Waiting } from '../../components/TabError'
import { Box, Slab, Txt, rubik } from '../../components/quests/parts'
import { EntryPage } from '../../components/journal/EntryPage'
import { Chip, dayName, entryCard, KIND_NAMES, LogCard } from '../../components/journal/parts'
import { Back } from '../../components/study/icons'
import { NoteSheet } from '../../components/study/NoteSheet'
import { GreenButton } from '../../components/study/parts'
import { Reflections } from '../../components/study/Reflections'
import { LambView } from '../../components/ui/LambView'
import { SoftScroll } from '../../components/ui/SoftScroll'
import { BOOKS, formatRef, getBook } from '../../constants/books'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useBookmarks, useReflections, useToggleBookmark } from '../../hooks/queries'
import { useJournal } from '../../hooks/use-journal'
import { useLeave } from '../../hooks/use-leave'
import { useReadingState, useReadingStatus, useReadingView } from '../../hooks/use-reading-state'
import { getChapterText } from '../../lib/bible-text'
import { liveEntries, monthAgo, type Entry } from '../../lib/journal'
import { deleteEntry, saveEntry } from '../../lib/journal-store'
import { passageLabel } from '../../lib/plans'
import { dayKey } from '../../lib/quests'
import { useTranslation } from '../../lib/reader-prefs'
import { ENTRY_KINDS, type EntryKind } from '../../lib/session-scripts'
import { verseKey } from '../../lib/reading-state'
import { highlightVerse, noteVerse, retryReading } from '../../lib/reading-store'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

export { TabErrorBoundary as ErrorBoundary }

const UNDO_MS = 6000
/** The sections, as `?tab=` names them. */
const TABS = ['all', 'journal', 'notes', 'highlights', 'bookmarks', 'reflections'] as const
type Tab = (typeof TABS)[number]
const NAMES: Record<Tab, string> = {
  all: 'All',
  journal: 'Journal',
  notes: 'Notes',
  highlights: 'Highlights',
  bookmarks: 'Bookmarks',
  reflections: 'Reflections',
}
const REMOVED = {
  journal: 'Entry deleted',
  notes: 'Note deleted',
  highlights: 'Highlight removed',
  bookmarks: 'Bookmark removed',
}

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

/**
 * The Activity log: the journal, notes, highlights, bookmarks and reflections. All and Journal go by day, the rest by book.
 */
export default function Notes() {
  const u = useDesignScale()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const leave = useLeave('/study')
  const params = useLocalSearchParams<{ tab?: string }>()
  const [picked, setTab] = useState<Tab>(() => TABS.find((t) => t === params.tab) ?? 'all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  /** The journal entry on its own page: an id, or `new`. */
  const [opened, setOpened] = useState<string | null>(null)
  const [kind, setKind] = useState<EntryKind | null>(null)
  const [undo, setUndo] = useState<
    (Kept & { from: Tab }) | { from: 'journal'; entry: Entry } | null
  >(null)
  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), UNDO_MS)
    return () => clearTimeout(t)
  }, [undo])

  const journal = useJournal()
  const entries = liveEntries(journal)
  const reflections = useReflections()
  // They are no longer written here, so the section is only for who has some, or while that cannot be said.
  const none = reflections.data
    ? !reflections.data.length
    : !reflections.isError && picked !== 'reflections'
  const tab: Tab = none && picked === 'reflections' ? 'all' : picked
  const view = useReadingView()
  const state = useReadingState()
  const status = useReadingStatus()
  const translation = useTranslation()
  const bookmarks = useBookmarks()
  const toggleBookmark = useToggleBookmark()
  /** What this section waits for; the journal, notes and highlights are on the device. */
  const asked = tab === 'bookmarks' ? bookmarks : tab === 'reflections' ? reflections : undefined
  const notes = tab === 'notes'
  const byBook = notes || tab === 'highlights' || tab === 'bookmarks'

  const bookmarkAt: Record<string, number> = Object.fromEntries(
    (bookmarks.data ?? []).map((b) => [
      verseKey(b.book_id, b.chapter, b.verse),
      Date.parse(b.created_at),
    ]),
  )
  const kept = (map: Record<string, unknown>, at: Record<string, number>): Kept[] =>
    Object.keys(map).flatMap((key) => {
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
  const items =
    tab === 'notes'
      ? kept(view.notes, view.noteAt)
      : tab === 'highlights'
        ? kept(view.highlights, view.hlAt)
        : tab === 'bookmarks'
          ? kept(bookmarkAt, bookmarkAt)
          : []
  const q = query.trim().toLowerCase()
  const found = items
    .filter((i) => !q || `${i.ref}\n${i.text}\n${i.note ?? ''}`.toLowerCase().includes(q))
    .sort((a, b) => b.at - a.at || b.chapter - a.chapter || b.verse - a.verse)
  // newest first: a book stands where its newest one does
  const books = [...new Set(found.map((i) => i.book))]

  const open = (i: Pick<Kept, 'book' | 'chapter' | 'verse'>) =>
    router.navigate({
      pathname: '/reader',
      params: { book: i.book, chapter: String(i.chapter), verse: String(i.verse) },
    })
  const openBible = () => {
    const [book, chapter] = (state.recent[0] ?? 'JHN:1').split(':')
    router.navigate({ pathname: '/reader', params: { book, chapter } })
  }
  // The All and Journal sections: everything with its day, newest first.
  const journalRow = (e: Entry) => ({
    key: e.id,
    day: e.day,
    at: e.createdAt,
    card: entryCard(e),
    onPress: () => setOpened(e.id),
  })
  const verseRows = (label: string, list: Kept[]) =>
    list.map((i) => ({
      key: `${label}:${i.key}`,
      day: i.at ? dayKey(new Date(i.at)) : '',
      at: i.at,
      card: {
        testID: `log-${label}-${i.key}`,
        kind: label,
        about: i.ref,
        text: label === 'Note' ? (i.note ?? '') : i.text,
        color: label === 'Highlight' ? i.color : undefined,
      },
      onPress: () => open(i),
    }))
  const rows =
    tab === 'journal'
      ? entries.filter((e) => !kind || e.kind === kind).map(journalRow)
      : tab === 'all'
        ? [
            ...entries.map(journalRow),
            ...verseRows('Note', kept(view.notes, view.noteAt)),
            ...verseRows('Highlight', kept(view.highlights, view.hlAt)),
            ...verseRows('Bookmark', kept(bookmarkAt, bookmarkAt)),
            ...(reflections.data ?? []).map((r) => {
              const at = Date.parse(r.created_at)
              return {
                key: r.id,
                day: dayKey(new Date(at)),
                at,
                card: {
                  testID: `log-${r.id}`,
                  kind: 'Reflection',
                  about:
                    r.book_id && r.chapter
                      ? formatRef({
                          bookId: r.book_id,
                          chapter: r.chapter,
                          verseStart: r.verse ?? undefined,
                        })
                      : `Day ${r.day_number}`,
                  text: r.body,
                },
                onPress: () => setTab('reflections'),
              }
            }),
          ]
        : []
  const shown = rows
    .filter((r) => !q || `${r.card.about}\n${r.card.text}`.toLowerCase().includes(q))
    .sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at)
  const days = [...new Set(shown.map((r) => r.day))]
  const kinds = ENTRY_KINDS.filter((k) => entries.some((e) => e.kind === k))
  const old = (tab === 'all' || tab === 'journal') && !q && !kind && monthAgo(entries, new Date())
  const entry = opened ? journal.entries[opened] : undefined
  const removeEntry = (e: Entry) => {
    setOpened(null)
    deleteEntry(e.id)
    setUndo({ from: 'journal', entry: e })
  }

  const remove = (i: Kept) => {
    setEditing(null)
    if (notes) noteVerse(i.book, i.chapter, i.verse, '')
    else if (tab === 'highlights') highlightVerse(i.book, i.chapter, i.verse, null)
    else
      toggleBookmark.mutate(
        { bookId: i.book, chapter: i.chapter, verses: [i.verse], on: false },
        { onError: () => setUndo(null) }, // it is back already
      )
    setUndo({ ...i, from: tab })
  }
  const putBack = () => {
    if (!undo) return
    if (undo.from === 'journal' && 'entry' in undo) {
      saveEntry(undo.entry)
      return setUndo(null)
    }
    if (!('verse' in undo)) return
    // with its old time, so it goes back to where it was
    const at = undo.at || undefined
    if (undo.from === 'notes') noteVerse(undo.book, undo.chapter, undo.verse, undo.note ?? '', at)
    else if (undo.from === 'bookmarks')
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
      {/* out of a screen reader's way while an entry's page lies over it */}
      <View
        style={{ flex: 1 }}
        accessibilityElementsHidden={!!opened}
        importantForAccessibility={opened ? 'no-hide-descendants' : 'auto'}
      >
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
              Activity log
            </Txt>
          </Box>
        </View>
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            accessibilityRole="tablist"
            contentContainerStyle={{ paddingHorizontal: 12 * u, gap: 6 * u }}
          >
            {TABS.filter((t) => t !== 'reflections' || !none).map((t) => (
              <Chip
                key={t}
                testID={`kept-tab-${t}`}
                name={NAMES[t]}
                on={tab === t}
                onPress={() => {
                  setTab(t)
                  setEditing(null)
                }}
              />
            ))}
          </ScrollView>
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
              {REMOVED[undo.from as keyof typeof REMOVED]}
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
          {old && (
            <Pressable
              testID="month-ago"
              onPress={() => setOpened(old.id)}
              accessibilityRole="button"
              accessibilityLabel={`One month ago you wrote: ${old.body}`}
              style={{
                borderRadius: 14 * u,
                backgroundColor: sc.tileSeed,
                padding: 12 * u,
                gap: 4 * u,
              }}
            >
              <Txt size={10} weight={700} color={qc.text}>
                One month ago you wrote…
              </Txt>
              <Txt size={11} weight={400} color={sc.verse} lineHeight={16} numberOfLines={2}>
                {old.body}
              </Txt>
            </Pressable>
          )}
          {tab === 'journal' && (
            <>
              <GreenButton label="New entry" w={130} h={32} onPress={() => setOpened('new')} />
              {kinds.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  accessibilityRole="tablist"
                  contentContainerStyle={{ gap: 6 * u }}
                >
                  {[null, ...kinds].map((k) => (
                    <Chip
                      key={k ?? 'every'}
                      name={k ? KIND_NAMES[k] : 'Every kind'}
                      on={kind === k}
                      onPress={() => setKind(k)}
                    />
                  ))}
                </ScrollView>
              )}
            </>
          )}
          {days.map((day) => (
            <View key={day} style={{ gap: 8 * u }}>
              <Txt size={11} weight={700} color={sc.dim} accessibilityRole="header">
                {dayName(day)}
              </Txt>
              {shown
                .filter((r) => r.day === day)
                .map((r) => (
                  <LogCard key={r.key} {...r.card} onPress={r.onPress} />
                ))}
            </View>
          ))}
          {(tab === 'all' || tab === 'journal') && !!rows.length && !shown.length && (
            <Center words="Nothing found." />
          )}
          {(tab === 'all' || tab === 'journal') &&
            !rows.length &&
            (tab === 'journal' || status === 'known' || reflections.data?.length === 0 ? (
              <View style={{ alignItems: 'center', gap: 10 * u, paddingVertical: 24 * u }}>
                <LambView view="front" look="default" size={96 * u} mood="happy" />
                <Txt size={11} weight={600} color={sc.dim} style={{ textAlign: 'center' }}>
                  {kind ? 'Nothing of that kind yet.' : 'What you write and keep shows up here.'}
                </Txt>
                {tab === 'all' && (
                  <GreenButton label="New entry" w={130} h={32} onPress={() => setOpened('new')} />
                )}
              </View>
            ) : status === 'failed' ? (
              <Center words="Couldn’t load." button="Try again" onPress={retryReading} />
            ) : null)}
          {tab === 'reflections' && reflections.data && (
            <Reflections list={reflections.data} q={q} />
          )}
          {byBook && !asked && !items.length && status === 'failed' && (
            <Center words="Couldn’t load." button="Try again" onPress={retryReading} />
          )}
          {byBook && !items.length && (asked ? asked.data : status === 'known') && (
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
                      {tab === 'highlights' &&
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
                            ...(tab === 'bookmarks'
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
      </View>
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
      {opened && (opened === 'new' || (entry && !entry.deleted)) && (
        <EntryPage
          key={opened}
          entry={entry ?? null}
          onClose={() => setOpened(null)}
          onDelete={removeEntry}
        />
      )}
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
