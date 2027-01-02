import { Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { formatRef } from '../../constants/books'
import type { Entry } from '../../lib/journal'
import { dayKey } from '../../lib/quests'
import { parseRef, refLabel, type EntryKind } from '../../lib/session-scripts'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'
import { Txt } from '../quests/parts'

export const KIND_NAMES: Record<EntryKind, string> = {
  gratitude: 'Gratitude',
  prayer: 'Prayer',
  reflection: 'Reflection',
  answer: 'Answer',
  journal: 'Journal',
}

/** "Psalm 23" or "Psalm 23:1-2", for an entry's ref. */
export function refText(ref: string): string {
  const verses = parseRef(ref)
  if (verses) return refLabel(verses)
  const [bookId, chapter] = ref.split('.')
  try {
    return formatRef({ bookId, chapter: Number(chapter) })
  } catch {
    return ref
  }
}

/** "Today", "Yesterday", "Mon, Dec 28", with the year when it is another one. */
export function dayName(day: string, now = new Date()): string {
  if (!day) return 'Earlier'
  if (day === dayKey(now)) return 'Today'
  if (day === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)))
    return 'Yesterday'
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(y !== now.getFullYear() && { year: 'numeric' }),
  })
}

/** One thing in the log: what it is, what it was about, and two lines of it. */
export function LogCard({
  testID,
  kind,
  about,
  text,
  color,
  onPress,
}: {
  testID: string
  kind: string
  about: string
  text: string
  /** A highlight's. */
  color?: string
  onPress: () => void
}) {
  const u = useDesignScale()
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[kind, about, text].filter(Boolean).join('. ')}
      style={{ borderRadius: 14 * u, backgroundColor: qc.white, padding: 12 * u, gap: 4 * u }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u }}>
        {color && (
          <View
            style={{
              width: 10 * u,
              height: 10 * u,
              borderRadius: 5 * u,
              backgroundColor: color,
            }}
          />
        )}
        <Txt size={9.5} weight={700} color={sc.orange}>
          {kind}
        </Txt>
      </View>
      {!!about && (
        <Txt size={10.5} weight={700} color={qc.text}>
          {about}
        </Txt>
      )}
      <Txt size={11} weight={400} color={sc.verse} lineHeight={16} numberOfLines={2}>
        {text}
      </Txt>
    </Pressable>
  )
}

export const entryCard = (e: Entry) => ({
  testID: `log-${e.id}`,
  kind: KIND_NAMES[e.kind],
  about: e.question || (e.ref ? refText(e.ref) : ''),
  text: e.body,
})

/** A row of choices that scrolls sideways when they do not fit, as they will not at large text. */
export function Chip({
  name,
  on,
  onPress,
  testID,
}: {
  name: string
  on: boolean
  onPress: () => void
  testID?: string
}) {
  const u = useDesignScale()
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={name}
      accessibilityState={{ selected: on }}
      style={{ minHeight: 44, justifyContent: 'center' }}
    >
      <View
        style={{
          borderRadius: 99,
          paddingVertical: 6 * u,
          paddingHorizontal: 11 * u,
          backgroundColor: on ? sc.segOn : qc.white,
        }}
      >
        <Txt size={10} weight={700} color={on ? qc.white : sc.segOff}>
          {name}
        </Txt>
      </View>
    </Pressable>
  )
}
