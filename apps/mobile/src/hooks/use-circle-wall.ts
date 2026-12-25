import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { withAnswered, withPost, withoutPost, type Board, type WallPost } from '../lib/circle-wall'
import {
  answerCirclePost,
  deleteCirclePost,
  getCircleWall,
  postCirclePrayer,
  reportCirclePost,
} from '../services/circle-fire'
import { useUserId } from './use-auth-context'

export const wallKey = (userId: string) => ['circleWall', userId] as const

/** `data` is null on a server without the wall. */
export function useCircleWall() {
  const userId = useUserId()
  return useQuery({ queryKey: wallKey(userId), queryFn: getCircleWall, staleTime: 0 })
}

export type NewPost = { id: string; kind: Board; text: string }
type Change = { action: 'delete' | 'answer' | 'report'; id: string }

const CHANGE = {
  delete: { send: deleteCirclePost, apply: withoutPost },
  answer: { send: answerCirclePost, apply: withAnswered },
  report: { send: reportCirclePost, apply: withoutPost },
}

/** Each write shows at once, is safe to repeat and puts the wall back if the server does not take it. */
export function useWallWrites(
  onPostFailed: (post: NewPost, error: Error) => void,
  onChangeFailed: () => void,
) {
  const qc = useQueryClient()
  const userId = useUserId()
  const key = wallKey(userId)
  const optimistic = async (update: (w: WallPost[]) => WallPost[]) => {
    await qc.cancelQueries({ queryKey: key })
    const before = qc.getQueryData<WallPost[] | null>(key)
    if (before) qc.setQueryData(key, update(before))
    return { before }
  }
  const settle = () => {
    qc.invalidateQueries({ queryKey: ['circleTonight'] })
    return qc.invalidateQueries({ queryKey: key })
  }

  // Offline they fail at once (words kept) instead of pausing with "+" locked; one scope, so a delete waits for its post.
  const queued = { networkMode: 'always', scope: { id: 'circle-wall' } } as const
  const post = useMutation({
    ...queued,
    mutationFn: (p: NewPost) => postCirclePrayer(p.id, p.kind, p.text.trim()),
    onMutate: (p) =>
      optimistic((w) =>
        withPost(w, {
          id: p.id,
          board: p.kind,
          body: p.text.trim(),
          userId,
          authorName: null,
          count: 0,
          userIds: [],
          done: false,
        }),
      ),
    onError: (e, p, ctx) => {
      // only this post comes back out: another write may have changed the wall meanwhile
      if (ctx?.before) qc.setQueryData<WallPost[]>(key, (w) => w && withoutPost(w, p.id))
      onPostFailed(p, e)
    },
    onSettled: settle,
  })
  const change = useMutation({
    ...queued,
    mutationFn: (c: Change) => CHANGE[c.action].send(c.id),
    onMutate: (c) => optimistic((w) => CHANGE[c.action].apply(w, c.id)),
    onError: (_e, _c, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before)
      onChangeFailed()
    },
    onSettled: settle,
  })

  return { post: post.mutate, posting: post.isPending, change: change.mutate }
}
