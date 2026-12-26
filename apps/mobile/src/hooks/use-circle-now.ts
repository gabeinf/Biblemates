import { useMemo } from 'react'
import { circleNow, type CircleNow } from '../lib/circle-people'
import { useAuthContext } from './use-auth-context'
import { useMembers, useMyCircle, useSharedStreak } from './queries'

/**
 * The circle today for screens that do not load the fire: from the streak, whose people are everyone, or on a server without it from
 * the members. Undefined while neither is known.
 */
export function useCircleNow(): CircleNow | undefined {
  const me = useAuthContext().userId ?? ''
  const people = useSharedStreak().data?.people
  const circle = useMyCircle().data
  const members = useMembers(circle?.id).data
  return useMemo(() => {
    if (people) return circleNow(people, me)
    if (circle === null) return circleNow([{ id: me, name: null, in: false }], me)
    return (
      members &&
      circleNow(
        members.map((m) => ({ id: m.user_id, name: m.profile?.display_name ?? null, in: false })),
        me,
      )
    )
  }, [people, circle, members, me])
}
