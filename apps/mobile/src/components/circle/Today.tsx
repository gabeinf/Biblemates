import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useChangeNote, useCircleFeed } from '../../hooks/queries'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useLooks, useMyLook } from '../../hooks/use-my-look'
import { getChapterText } from '../../lib/bible-text'
import { feedLines, type FeedItem, type FeedLine } from '../../lib/circle-feed'
import { passageLabel } from '../../lib/plans'
import { dayKey } from '../../lib/quests'
import { useTranslation } from '../../lib/reader-prefs'
import { selectionLabel } from '../../lib/reader-verses'
import { DEFAULT_LOOK } from '../../lib/sheepLook'
import { cc } from '../../theme/circle'
import { Rise, Txt } from '../quests/parts'
import { SheepPfp } from '../SheepPfp'
import { CardShell } from './parts'
import { confirm, Link } from './Wall'

const SHOWN = 5

const dayTitle = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

/** "Today in your circle", under the walls: five lines, and "See all" for the last 14 days. Not shown to someone alone. */
export function CircleToday({ youId, focused }: { youId: string; focused: boolean }) {
  const u = useDesignScale()
  const q = useCircleFeed()
  const feed = q.data
  const { refetch } = q
  useEffect(() => {
    if (focused) void refetch()
  }, [focused, refetch])
  const [all, setAll] = useState(false)
  const mine = useMyLook()
  const others = useLooks([
    ...new Set((feed?.items ?? []).map((i) => i.userId).filter((id) => id !== youId)),
  ])
  if (!feed || feed.alone || !feed.items.length) return null
  const lines = feedLines(feed.items, youId)
  const today = dayKey(new Date())
  const todays = lines.filter((l) => l.day >= today) // a friend ahead in time is on tomorrow
  const heading = (day?: string) => day && (day >= today ? 'Today' : dayTitle(day))
  const shown = all ? lines : todays.slice(0, SHOWN)
  const more = lines.length > Math.min(todays.length, SHOWN)
  return (
    <Rise index={6} testID="circle-today">
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 4 * u,
          paddingLeft: 14 * u,
          paddingRight: 14 * u,
          minHeight: 44,
        }}
      >
        <Txt size={12.5} weight={700} color={cc.title} accessibilityRole="header">
          Today in your circle
        </Txt>
        {more && (
          <Pressable
            testID="today-all"
            onPress={() => setAll((a) => !a)}
            accessibilityRole="button"
            accessibilityState={{ expanded: all }}
            style={{
              minWidth: 44,
              minHeight: 44,
              alignItems: 'flex-end',
              justifyContent: 'center',
            }}
          >
            <Txt size={10} weight={700} color={cc.title}>
              {all ? 'See less' : 'See all'}
            </Txt>
          </Pressable>
        )}
      </View>
      {shown.length > 0 && (
        <CardShell>
          <View style={{ padding: 12 * u, gap: 10 * u }}>
            {shown.map((line, i) => (
              <View key={line.key} style={{ gap: 6 * u }}>
                {all && heading(line.day) !== heading(shown[i - 1]?.day) && (
                  <Txt size={9} weight={700} color={cc.muted} accessibilityRole="header">
                    {heading(line.day)}
                  </Txt>
                )}
                <Line
                  line={line}
                  youId={youId}
                  look={(line.userId === youId ? mine : others?.[line.userId]) ?? DEFAULT_LOOK}
                />
              </View>
            ))}
          </View>
        </CardShell>
      )}
    </Rise>
  )
}

function Line({ line, youId, look }: { line: FeedLine; youId: string; look: typeof DEFAULT_LOOK }) {
  const u = useDesignScale()
  return (
    <View testID={`today-${line.key}`} style={{ flexDirection: 'row', gap: 8 * u }}>
      <SheepPfp look={look} size={22 * u} />
      <View style={{ flex: 1, gap: 6 * u }}>
        <Txt size={10.5} weight={600} color={cc.body} lineHeight={15}>
          {line.text}
        </Txt>
        {line.notes.map((n) => (
          <Note key={n.noteId} note={n} mine={n.userId === youId} />
        ))}
      </View>
    </View>
  )
}

function Note({ note, mine }: { note: FeedItem; mine: boolean }) {
  const u = useDesignScale()
  const translation = useTranslation()
  const change = useChangeNote()
  const { book = '', chapter = 0, verses = [], noteId: id = '' } = note
  const text = getChapterText(book, chapter, translation)
    .filter((v) => verses.includes(v.verse))
    .map((v) => v.text)
    .join(' ')
  return (
    <View testID={`note-${id}`} style={{ flexDirection: 'row', gap: 8 * u }}>
      <View style={{ flex: 1, gap: 3 * u }}>
        <Txt size={9} weight={700} color={cc.muted}>
          {selectionLabel(passageLabel({ bookId: book, chapter }), verses)}
        </Txt>
        <Txt size={9.5} weight={500} color={cc.muted} lineHeight={13} numberOfLines={4}>
          {text}
        </Txt>
        <Txt size={10.5} weight={500} color={cc.body} lineHeight={14}>
          {note.body}
        </Txt>
      </View>
      {mine ? (
        <Link
          label="Delete"
          a11y="Delete your shared note"
          onPress={() => change.mutate({ action: 'delete', id })}
        />
      ) : (
        <Link
          label="Report"
          a11y="Report this note"
          onPress={() =>
            confirm('Report this post?', 'It will be hidden for you.', 'Report', () =>
              change.mutate({ action: 'report', id }),
            )
          }
        />
      )}
    </View>
  )
}
