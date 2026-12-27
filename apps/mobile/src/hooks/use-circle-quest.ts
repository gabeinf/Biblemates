import { useEffect } from 'react'
import { usePathname } from 'expo-router'
import { getQuestState, setCircleNow } from '../lib/quest-store'
import { circleQuestOf } from '../lib/session-friends'
import { useMembers, useMyCircle, usePrayerRequests } from './queries'

/** How often the open Quests tab looks again: a request that is answered or removed says nothing to the other phones. */
const LOOK_AGAIN_MS = 30_000

/**
 * Mounted once in the signed-in area. The Circle quest is there only while another member has an open prayer request, and the
 * weekly fire only in a circle of two or more. What is not known yet stays as it was last time.
 */
export function useCircleQuest(userId: string | null) {
  const circle = useMyCircle().data
  const members = useMembers(circle?.id).data
  const watch = usePathname() === '/quests'
  const { data: prayers, refetch } = usePrayerRequests(circle?.id, watch && LOOK_AGAIN_MS)
  const id = circle?.id
  useEffect(() => {
    if (watch && id) void refetch()
  }, [watch, id, refetch])

  useEffect(() => {
    if (!userId || circle === undefined) return
    if (circle === null) return setCircleNow({ team: false, circle: null })
    if (!members) return
    const now = getQuestState().circle
    setCircleNow({
      team: members.length >= 2,
      circle: prayers ? circleQuestOf({ members, prayers, me: userId }, now?.whoId) : now,
    })
  }, [userId, circle, members, prayers])
}
