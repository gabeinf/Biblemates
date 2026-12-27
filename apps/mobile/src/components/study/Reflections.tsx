import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import ReflectionCard from '../ReflectionCard'
import { Txt } from '../quests/parts'
import { formatRef } from '../../constants/books'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useMembers, useMyCircle } from '../../hooks/queries'
import type { Reflection } from '../../types/db'
import { qc } from '../../theme/quests'

const refOf = (r: Reflection) =>
  r.book_id && r.chapter
    ? formatRef({ bookId: r.book_id, chapter: r.chapter, verseStart: r.verse ?? undefined })
    : `Day ${r.day_number}`

/** The reflections you wrote, and those your circle shared with you: newest first. The verse opens the reader there. */
export function Reflections({ list, q }: { list: Reflection[]; q: string }) {
  const u = useDesignScale()
  const router = useRouter()
  const members = useMembers(useMyCircle().data?.id).data ?? []
  const found = list.filter((r) => `${refOf(r)}\n${r.body}`.toLowerCase().includes(q))
  if (!found.length)
    return (
      <Txt size={11} weight={600} color={qc.muted} style={{ textAlign: 'center' }}>
        Nothing found.
      </Txt>
    )
  return found.map((r) => (
    <View
      key={r.id}
      testID={`reflection-${r.id}`}
      style={{ borderRadius: 14 * u, backgroundColor: qc.white, padding: 12 * u }}
    >
      <Pressable
        disabled={!r.book_id}
        onPress={() =>
          router.navigate({
            pathname: '/reader',
            params: {
              book: r.book_id!,
              chapter: String(r.chapter),
              ...(r.verse && { verse: String(r.verse) }),
            },
          })
        }
        accessibilityRole={r.book_id ? 'button' : 'text'}
        accessibilityLabel={refOf(r)}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Txt size={10.5} weight={700} color={qc.text}>
          {refOf(r)}
        </Txt>
      </Pressable>
      <ReflectionCard reflection={r} members={members} />
    </View>
  ))
}
