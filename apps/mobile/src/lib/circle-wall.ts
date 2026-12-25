/** Prayer wall and praise board rules (server: supabase/migrations/..._circle_wall.sql). */

export const POST_MAX = 280
export const COUNT_FROM = 240

export type Board = 'prayer' | 'praise'
export type WallPost = {
  id: string
  board: Board
  body: string
  userId: string
  authorName: string | null
  /** Prayers for a request, cheers for a praise. */
  count: number
  userIds: string[]
  /** You prayed for it (request) or cheered it (praise). */
  done: boolean
}

/** A uuid v4 for a new post, made here so that retrying a failed send cannot post twice. */
export const newPostId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16)
    return (c === 'x' ? r : (r & 3) | 8).toString(16)
  })

export const withPost = (wall: WallPost[], post: WallPost) => [
  post,
  ...wall.filter((p) => p.id !== post.id),
]
export const withoutPost = (wall: WallPost[], id: string) => wall.filter((p) => p.id !== id)

/** Marked answered: it moves to the top of the praise board, where nobody has cheered it yet. */
export function withAnswered(wall: WallPost[], id: string): WallPost[] {
  const post = wall.find((p) => p.id === id)
  if (!post || post.board === 'praise') return wall
  return withPost(wall, { ...post, board: 'praise', count: 0, userIds: [], done: false })
}

/** "I prayed" on a request, "Cheer" on a praise. */
export const withReacted = (wall: WallPost[], id: string, userId: string) =>
  wall.map((p) =>
    p.id === id && !p.done
      ? { ...p, done: true, count: p.count + 1, userIds: [...p.userIds, userId] }
      : p,
  )
