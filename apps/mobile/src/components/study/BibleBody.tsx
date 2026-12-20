import { useEffect, useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { BOOKS, formatRef, getBook, parseReference } from '../../constants/books'
import { BOOK_META, CATEGORY_COLOR } from '../../constants/book-meta'
import { searchVerses } from '../../lib/bible-text'
import { SegmentedControl } from '../quests/SegmentedControl'
import { Box, Slab, Txt, rubik } from '../quests/parts'
import { SearchIcon } from './icons'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** The sixteen books the lab shows before "Show all": the Pentateuch, history up to 2 Kings, then Job, Psalms, Proverbs, Isaiah; and the New Testament up to 2 Timothy. */
const FEATURED = new Set(
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI JOB PSA PRO ISA MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI'.split(
    ' ',
  ),
)
const CELL_W = (275 - 21) / 4

/** "Psalm 23" for a stored `PSA:23` recent entry. */
export function recentLabel(key: string) {
  const [book, chapter] = key.split(':')
  const name = getBook(book).name
  return `${name === 'Psalms' ? 'Psalm' : name} ${chapter}`
}

/** Bible segment: search, the last three chapters, the testament toggle and the book grid (reference y 210..). */
export function BibleBody({
  recent,
  lastBook,
  onOpenBook,
  onOpenVerse,
  onBottom,
}: {
  recent: readonly string[]
  /** The book id of the last chapter opened: it gets the gold dot. */
  lastBook: string | null
  onOpenBook: (bookId: string) => void
  /** Opens the Reader at a chapter (and a verse, from a search result). */
  onOpenVerse: (bookId: string, chapter: number, verse?: number) => void
  /** Where this body ends, in reference px: the screen sizes its scroll area from it. */
  onBottom: (y: number) => void
}) {
  const u = useDesignScale()
  const [testament, setTestament] = useState<'OT' | 'NT'>('OT')
  const [all, setAll] = useState(false)
  const [query, setQuery] = useState('')
  const [resultsH, setResultsH] = useState(0)
  const q = query.trim()
  const hits = useMemo(() => (q.length >= 2 ? searchVerses(q) : []), [q])
  const jump = useMemo(() => (q ? parseReference(q) : null), [q])
  const books = BOOK_META.filter((b) => b.testament === testament)
  const shown = all ? books : books.filter((b) => FEATURED.has(b.id))
  const rows = Math.ceil(shown.length / 4)
  const gridH = rows * 46 + (rows - 1) * 7
  const total = BOOKS.filter((b) => b.testament === testament).length

  useEffect(
    () => onBottom(q ? 252 + resultsH / u + 24 : 324 + gridH + 9 + 14 + 24),
    [q, resultsH, u, gridH, onBottom],
  )

  return (
    <>
      <Box x={12} y={210} w={275} h={34} rise={0}>
        <Slab w={275} h={34} radius={17} bg={qc.white} edge={qc.cardEdge} lift={2}>
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8 * u,
              paddingHorizontal: 14 * u,
            }}
          >
            <SearchIcon size={14 * u} />
            <TextInput
              testID="bible-search"
              value={query}
              onChangeText={setQuery}
              placeholder="Search a verse or word"
              placeholderTextColor={sc.muted}
              accessibilityLabel="Search a verse or word"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
              style={{
                flex: 1,
                fontFamily: rubik[500],
                fontSize: 10.5 * u,
                color: qc.text,
                padding: 0,
              }}
            />
          </View>
        </Slab>
      </Box>

      {q ? (
        <Box x={12} y={252} w={275} testID="search-results" style={{ gap: 6 * u }}>
          <View onLayout={(e) => setResultsH(e.nativeEvent.layout.height)} style={{ gap: 6 * u }}>
            {jump && (
              <Pressable
                testID="search-jump"
                onPress={() => onOpenVerse(jump.bookId, jump.chapter, jump.verseStart ?? undefined)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${formatRef(jump)}`}
              >
                <View
                  style={{
                    width: 275 * u,
                    borderRadius: 12 * u,
                    backgroundColor: qc.white,
                    padding: 10 * u,
                  }}
                >
                  <Txt size={10.5} weight={700} color={sc.recentText}>
                    Open {formatRef(jump)}
                  </Txt>
                </View>
              </Pressable>
            )}
            {hits.map((h) => (
              <Pressable
                key={`${h.bookId}:${h.chapter}:${h.verse}`}
                onPress={() => onOpenVerse(h.bookId, h.chapter, h.verse)}
                accessibilityRole="button"
                accessibilityLabel={`${formatRef({ bookId: h.bookId, chapter: h.chapter, verseStart: h.verse })}. ${h.text}`}
              >
                <View
                  style={{
                    width: 275 * u,
                    borderRadius: 12 * u,
                    backgroundColor: qc.white,
                    padding: 10 * u,
                    gap: 2 * u,
                  }}
                >
                  <Txt size={9.5} weight={700} color={sc.indigo}>
                    {formatRef({ bookId: h.bookId, chapter: h.chapter, verseStart: h.verse })}
                  </Txt>
                  <Txt size={9.5} weight={500} color={qc.text} numberOfLines={2} lineHeight={13}>
                    {h.text}
                  </Txt>
                </View>
              </Pressable>
            ))}
            {!hits.length && !jump && (
              <Txt testID="search-empty" size={10} weight={600} color={sc.recent}>
                {q.length < 2 ? 'Keep typing…' : 'No verses match those words.'}
              </Txt>
            )}
          </View>
        </Box>
      ) : (
        <>
          {recent.length > 0 && (
            <Box
              x={12}
              y={252}
              w={275}
              h={24}
              rise={1}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}
            >
              <Txt size={8.5} weight={700} color={sc.recent} style={{ marginRight: 2 * u }}>
                Recent
              </Txt>
              {recent.map((r) => (
                <Pressable
                  key={r}
                  testID={`recent-${r}`}
                  onPress={() => {
                    const [book, chapter] = r.split(':')
                    onOpenVerse(book, Number(chapter))
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={recentLabel(r)}
                >
                  <Slab
                    w={recentLabel(r).length * 5.2 + 20}
                    h={24}
                    radius={12}
                    bg={qc.white}
                    edge={qc.cardEdge}
                    lift={2}
                  >
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                      <Txt size={9.5} weight={600} color={sc.recentText}>
                        {recentLabel(r)}
                      </Txt>
                    </View>
                  </Slab>
                </Pressable>
              ))}
            </Box>
          )}
          <SegmentedControl
            id="testament"
            value={testament === 'OT' ? 0 : 1}
            onChange={(i) => {
              setTestament(i === 0 ? 'OT' : 'NT')
              setAll(false)
            }}
            names={['Old Testament', 'New Testament']}
            colors={{ off: sc.segOff, on: sc.segOn }}
            y={288}
            h={26}
            size={10}
            rise={2}
          />
          <Box
            testID="book-grid"
            x={12}
            y={324}
            w={275}
            h={gridH}
            rise={3}
            style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 7 * u, rowGap: 7 * u }}
          >
            {shown.map((b) => (
              <Pressable
                key={b.id}
                testID={`book-${b.id}`}
                onPress={() => onOpenBook(b.id)}
                accessibilityRole="button"
                accessibilityLabel={getBook(b.id).name}
                style={{ width: CELL_W * u, height: 46 * u }}
              >
                <Slab w={CELL_W} h={46} radius={14} bg={qc.white} edge={qc.cardEdge} lift={2}>
                  <View
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 9 * u,
                      bottom: 9 * u,
                      width: 3 * u,
                      borderTopRightRadius: 3 * u,
                      borderBottomRightRadius: 3 * u,
                      backgroundColor: CATEGORY_COLOR[b.category],
                    }}
                  />
                  <Box x={11} y={8}>
                    <Txt size={13} weight={700} color={CATEGORY_COLOR[b.category]}>
                      {b.abbr}
                    </Txt>
                  </Box>
                  <Box x={11} y={27} w={CELL_W - 15}>
                    <Txt size={7.5} weight={600} color={sc.muted} numberOfLines={1}>
                      {b.short}
                    </Txt>
                  </Box>
                  {b.id === lastBook && (
                    <Box
                      testID="last-read"
                      x={CELL_W - 12}
                      y={6}
                      w={6}
                      h={6}
                      style={{ borderRadius: 3 * u, backgroundColor: qc.gold }}
                    />
                  )}
                </Slab>
              </Pressable>
            ))}
          </Box>
          <Box x={0} y={324 + gridH + 9} w={299} rise={4} style={{ alignItems: 'center' }}>
            <Pressable onPress={() => setAll((a) => !a)} accessibilityRole="button" hitSlop={8 * u}>
              <Txt size={9.5} weight={700} color={sc.link}>
                {all ? 'Show fewer books' : `Show all ${total} books`}
              </Txt>
            </Pressable>
          </Box>
        </>
      )}
    </>
  )
}
