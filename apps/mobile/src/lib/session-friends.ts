/** Who a prayer session offers: the circle's other members, each with their newest open request as the hint. */
import { circleNow } from './circle-people'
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

/** Up to four friends, those with an open request first. Alone in the circle: one line, "Someone I care about". */
export function friendOptions(src: FriendSource): Option[] {
  const open = (id: string) =>
    src.prayers
      .filter((p) => p.user_id === id && !p.answered_at)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const people = src.members.map((m) => ({
    id: m.user_id,
    name: m.profile?.display_name ?? null,
    in: false,
  }))
  const friends = circleNow(people, src.me)
    .seats.filter((s) => !s.you)
    .map((s) => ({ id: s.id, name: s.label, req: open(s.id) }))
    .sort((a, b) => Number(!!b.req) - Number(!!a.req))
    .slice(0, 4)
    .map((f): Option => ({ label: f.name, id: f.id, sub: f.req ? hint(f.req.body) : undefined }))
  return friends.length ? friends : [FALLBACK]
}

/** The Circle quest's friend: whoever has an open request, else the first other member. Null when alone. */
export function circleQuestTarget(src: FriendSource): { who: string; whoId: string } | null {
  const f = friendOptions(src)[0]
  return typeof f === 'object' && f.id ? { who: f.label, whoId: f.id } : null
}
