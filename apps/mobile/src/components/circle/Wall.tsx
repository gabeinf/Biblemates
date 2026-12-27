import { Alert, Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { firstName } from '../../lib/circle-fire'
import type { Board, WallPost } from '../../lib/circle-wall'
import { DEFAULT_LOOK, type SheepLook } from '../../lib/sheepLook'
import { cc } from '../../theme/circle'
import { Rise, Txt } from '../quests/parts'
import { SheepPfp } from '../SheepPfp'
import { CardShell, PlateButton } from './parts'

export const BOARDS = {
  prayer: {
    title: 'Prayer wall',
    add: 'Add a prayer request',
    empty: 'Nothing here yet. What can your circle pray for?',
    alone: 'Nothing here yet. What would you like to pray for?',
  },
  praise: {
    title: 'Praise board',
    add: 'Share a praise',
    empty: 'Nothing here yet. What has God done?',
    alone: 'Nothing here yet. What has God done?',
  },
} as const

export type WallActions = {
  onPray: (post: WallPost) => void
  onCheer: (post: WallPost) => void
  onDelete: (post: WallPost) => void
  onAnswer: (post: WallPost) => void
  onReport: (post: WallPost) => void
}

export const confirm = (title: string, message: string | undefined, yes: string, run: () => void) =>
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: yes, style: 'destructive', onPress: run },
  ])

/** The two boards, always there, each with its "+". */
export function Wall({
  posts,
  youId,
  looks,
  seeds,
  adding,
  alone,
  onAdd,
  ...actions
}: {
  posts: readonly WallPost[]
  youId: string
  looks: Readonly<Record<string, SheepLook>>
  /** Seeds the quest paid for a prayer tapped on this visit, by post id. */
  seeds: Readonly<Record<string, number>>
  /** A post is still on its way: "+" waits. */
  adding: boolean
  /** Nobody else to speak of (circle-people.ts). */
  alone: boolean
  onAdd: (board: Board) => void
} & WallActions) {
  const u = useDesignScale()
  return (
    <>
      {(['prayer', 'praise'] as const).map((board, i) => {
        const { title, add } = BOARDS[board]
        const list = posts.filter((p) => p.board === board)
        return (
          <Rise key={board} index={4 + i} testID={`wall-${board}`}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 4 * u,
                paddingLeft: 14 * u,
                paddingRight: 12 * u,
              }}
            >
              <Txt size={12.5} weight={700} color={cc.title} accessibilityRole="header">
                {title}
              </Txt>
              <Pressable
                testID={`add-${board}`}
                onPress={() => onAdd(board)}
                disabled={adding}
                accessibilityRole="button"
                accessibilityLabel={add}
                accessibilityState={{ disabled: adding }}
                style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}
              >
                <View
                  style={{
                    width: 26 * u,
                    height: 26 * u,
                    borderRadius: 99,
                    backgroundColor: cc.pray,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: adding ? 0.5 : 1,
                  }}
                >
                  <Txt size={16} weight={700} color={cc.white} lineHeight={20}>
                    +
                  </Txt>
                </View>
              </Pressable>
            </View>
            {list.length === 0 ? (
              <Txt
                size={10}
                weight={500}
                color={cc.muted}
                lineHeight={14}
                style={{ paddingHorizontal: 14 * u, paddingBottom: 6 * u }}
              >
                {BOARDS[board][alone ? 'alone' : 'empty']}
              </Txt>
            ) : (
              list.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  mine={post.userId === youId}
                  looks={looks}
                  seeds={seeds[post.id] ?? 0}
                  {...actions}
                />
              ))
            )}
          </Rise>
        )
      })}
    </>
  )
}

export function Link({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      // a 44pt target that sits in the card's padding instead of making the card taller
      style={{
        minWidth: 44,
        minHeight: 44,
        marginTop: -12,
        marginBottom: -8,
        paddingTop: 12,
        alignItems: 'flex-end',
      }}
    >
      <Txt size={9} weight={600} color={cc.muted}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** A post in the tab's card style, as tall as its words. */
function PostCard({
  post,
  mine,
  looks,
  seeds,
  onPray,
  onCheer,
  onDelete,
  onAnswer,
  onReport,
}: {
  post: WallPost
  mine: boolean
  looks: Readonly<Record<string, SheepLook>>
  seeds: number
} & WallActions) {
  const u = useDesignScale()
  const author = mine ? 'You' : firstName(post.authorName)
  const praise = post.board === 'praise'
  const heads = (praise ? [post.userId] : post.userIds.slice(0, 3)).map(
    (id) => looks[id] ?? DEFAULT_LOOK,
  )
  const reaction = praise
    ? {
        label: post.done ? 'Cheered' : 'Cheer',
        face: post.done ? cc.cheerDone : cc.cheer,
        edge: post.done ? cc.cheerDoneEdge : cc.cheerEdge,
        color: post.done ? cc.cheerDoneText : cc.cheerText,
        a11y: post.done ? `Cheered ${author}` : `Cheer ${author}`,
        onPress: () => onCheer(post),
      }
    : {
        label: post.done ? (seeds > 0 ? `Prayed  +${seeds}` : 'Prayed') : 'I prayed',
        face: post.done ? cc.prayDone : cc.pray,
        edge: post.done ? cc.prayDoneEdge : cc.prayEdge,
        color: post.done ? cc.prayDoneText : cc.white,
        a11y: post.done ? `Prayed for ${author}` : `I prayed for ${author}`,
        onPress: () => onPray(post),
      }
  return (
    <View testID={`post-${post.id}`} style={{ marginBottom: 8 * u }}>
      <CardShell>
        <View style={{ padding: 12 * u, paddingBottom: 9 * u, gap: 8 * u }}>
          <View style={{ flexDirection: 'row', gap: 10 * u }}>
            <Txt size={10.5} weight={500} color={cc.body} lineHeight={14} style={{ flex: 1 }}>
              {post.body}
            </Txt>
            {mine ? (
              <Link
                label="Delete"
                a11y="Delete your post"
                onPress={() =>
                  confirm('Delete this post?', undefined, 'Delete', () => onDelete(post))
                }
              />
            ) : (
              <Link
                label="Report"
                a11y={`Report ${author}’s post`}
                onPress={() =>
                  confirm('Report this post?', 'It will be hidden for you.', 'Report', () =>
                    onReport(post),
                  )
                }
              />
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 31 * u }}>
            <View style={{ flexDirection: 'row' }}>
              {heads.map((look, i) => (
                <View key={i} style={{ marginRight: -5 * u }}>
                  <SheepPfp look={look} size={17 * u} />
                </View>
              ))}
            </View>
            <Txt
              size={8.5}
              weight={600}
              color={cc.muted}
              numberOfLines={1}
              style={{ flex: 1, marginLeft: (heads.length ? 11 : 0) * u }}
            >
              {`${author} · ${post.count} ${praise ? 'cheers' : 'prayed'}`}
            </Txt>
            {!mine && (
              <PlateButton
                label={reaction.label}
                face={reaction.face}
                edge={reaction.edge}
                color={reaction.color}
                disabled={post.done}
                accessibilityLabel={reaction.a11y}
                onPress={reaction.onPress}
              />
            )}
            {mine && !praise && (
              <PlateButton
                label="Answered"
                face={cc.cheer}
                edge={cc.cheerEdge}
                color={cc.cheerText}
                accessibilityLabel="Mark your request answered"
                onPress={() => onAnswer(post)}
              />
            )}
          </View>
        </View>
      </CardShell>
    </View>
  )
}
