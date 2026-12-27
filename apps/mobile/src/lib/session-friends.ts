/** Who a prayer session offers: the circle's other members, each with their newest open request as the hint. */
import { circleNow } from './circle-people'
import type { CircleQuest } from './quests'
import type { Option } from './session-scripts'

export type FriendSource = {
  members: readonly { user_id: string; profile?: { display_name: string | null } | null }[]
  prayers: readonly {
    user_id: string
    body: string
    answered_at: string | null
    created_at: string
  }[]
  me: string
}

const FALLBACK: Option = { label: 'Someone I care about' }
const hint = (body: string) => (body.length > 30 ? `${body.slice(0, 29).trimEnd()}…` : body)

const openRequest = (src: FriendSource, id: string) =>
  src.prayers
    .filter((p) => p.user_id === id && !p.answered_at)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]

/** The circle's other members, those with an open request first. */
const friendsOf = (src: FriendSource) =>
  circleNow(
    src.members.map((m) => ({
      id: m.user_id,
      name: m.profile?.display_name ?? null,
      in: false,
    })),
    src.me,
  )
    .seats.filter((s) => !s.you)
    .map((s) => ({ id: s.id, name: s.label, req: openRequest(src, s.id) }))
    .sort((a, b) => Number(!!b.req) - Number(!!a.req))

/** Up to four friends, those with an open request first. Alone in the circle: one line, "Someone I care about". */
export function friendOptions(src: FriendSource): Option[] {
  const friends = friendsOf(src)
    .slice(0, 4)
    .map((f): Option => ({ label: f.name, id: f.id, sub: f.req ? hint(f.req.body) : undefined }))
  return friends.length ? friends : [FALLBACK]
}

/** Another member with an open request, and its first line. Null without one. `keep`: whose it is now, while theirs is open. */
export function circleQuestOf(src: FriendSource, keep?: string): CircleQuest | null {
  const asking = friendsOf(src).filter((f) => f.req)
  const f = asking.find((x) => x.id === keep) ?? asking[0]
  return f
    ? { who: f.name, whoId: f.id, line: f.req.body.trim().split('\n')[0].slice(0, 120) }
    : null
}
