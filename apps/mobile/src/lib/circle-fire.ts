/**
 * Circle tab rules, as pure functions: what the fire card says, when the bonfire burns, and how a tap changes the
 * cached tonight (optimistic updates). The server is the source of truth (supabase/migrations/..._circle_fire.sql).
 */
import type { MoodStep } from '../hooks/use-sheep-mood'

export const MAX_MEMBERS_SHOWN = 6

export type TonightMember = {
  userId: string
  displayName: string | null
  joinedAt: string
  lit: boolean
  litAt: string | null
  /** The caller already nudged this member tonight (server answer, so it survives a restart). */
  nudged: boolean
}
export type PrayerCard = {
  id: string
  body: string
  userId: string
  authorName: string | null
  prayedCount: number
  prayerUserIds: string[]
  /** Requests by others you have not prayed for (the red "N new" tag). */
  newCount: number
}
export type PraiseCard = {
  id: string
  body: string
  userId: string
  authorName: string | null
  cheerCount: number
  cheered: boolean
}
export type CircleTonight = {
  circleId: string
  memberCount: number
  /** "Day N together". */
  streak: number
  /** Caller first, then by join date, at most MAX_MEMBERS_SHOWN. */
  members: TonightMember[]
  prayer: PrayerCard | null
  praise: PraiseCard | null
}

export const litCount = (members: readonly TonightMember[]) => members.filter((m) => m.lit).length

/** The bonfire burns when every shown member has lit the fire (a circle of more than six shows and counts the first six). */
export const isBonfire = (members: readonly TonightMember[]) =>
  members.length > 0 && litCount(members) === members.length

/** Copy of the "Tonight’s fire" card (the reference's, with the member count in place of 6). */
export function fireCopy(members: readonly TonightMember[]) {
  if (isBonfire(members)) return { title: 'Bonfire night', subtitle: 'Everyone is here. Bonfire!' }
  return {
    title: 'Tonight’s fire',
    subtitle: `${litCount(members)} of ${members.length} shepherds have lit it`,
  }
}

/** First name for toasts and the wall ("Rachel"); a member without a name is "A shepherd". */
export const firstName = (name: string | null | undefined) =>
  name?.trim().split(/\s+/)[0] || 'A shepherd'

export const memberLabel = (m: TonightMember, youId: string) =>
  m.userId === youId ? 'You' : firstName(m.displayName)

/** "You lit the fire at 7:40 am" (the caller's own lit time, 12-hour, lower-case am/pm). */
export function litTimeLabel(iso: string | null): string {
  const d = iso ? new Date(iso) : null
  if (!d || Number.isNaN(d.getTime())) return 'You lit the fire'
  const h = d.getHours()
  const m = String(d.getMinutes()).padStart(2, '0')
  return `You lit the fire at ${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`
}

// ---- optimistic updates (each returns a new tonight; the server answer replaces it)

export const withLit = (t: CircleTonight, userId: string, nowIso: string): CircleTonight => ({
  ...t,
  members: t.members.map((m) =>
    m.userId === userId && !m.lit ? { ...m, lit: true, litAt: nowIso } : m,
  ),
})

export const withNudged = (t: CircleTonight, userId: string): CircleTonight => ({
  ...t,
  members: t.members.map((m) => (m.userId === userId ? { ...m, nudged: true } : m)),
})

export const withPrayed = (t: CircleTonight, requestId: string, userId: string): CircleTonight =>
  t.prayer?.id === requestId && !t.prayer.prayerUserIds.includes(userId)
    ? {
        ...t,
        prayer: {
          ...t.prayer,
          prayedCount: t.prayer.prayedCount + 1,
          prayerUserIds: [...t.prayer.prayerUserIds, userId],
          newCount: Math.max(0, t.prayer.newCount - 1),
        },
      }
    : t

export const withCheered = (t: CircleTonight, requestId: string): CircleTonight =>
  t.praise?.id === requestId && !t.praise.cheered
    ? { ...t, praise: { ...t.praise, cheered: true, cheerCount: t.praise.cheerCount + 1 } }
    : t

/** The same circle on a new day: every fire is out and every nudge is free again. */
export const newNight = (t: CircleTonight): CircleTonight => ({
  ...t,
  members: t.members.map((m) => ({ ...m, lit: false, litAt: null, nudged: false })),
})

/** Members who lit since `before` and were not lit then (someone else lit while you watched). */
export const newlyLit = (before: readonly TonightMember[], after: readonly TonightMember[]) =>
  after.filter((m) => m.lit && before.some((b) => b.userId === m.userId && !b.lit))

// ---- the main sheep's moods (Circle reference, circle.wire.js). Each sequence ends on idle.
export const CIRCLE_PLAYS = {
  /** Tapped a lit member, or someone else lit and it is not the sixth. */
  happy: [{ mood: 'happy', ms: 1500 }],
  /** Nudged a sleeper. */
  bleat: [{ mood: 'excited', ms: 1600 }],
  /** I prayed. */
  prayed: [{ mood: 'proud', ms: 2600 }],
  /** Cheered. */
  cheered: [{ mood: 'excited', ms: 2200 }],
  /** The sixth fire. */
  bonfire: [{ mood: 'celebrate', ms: 3200 }],
} as const satisfies Record<string, readonly MoodStep[]>

/**
 * Where each sheep stands (x, y, w, h in reference px) for a circle of 1..6: you left of the fire, the second right of
 * it, the rest smaller around the back (Design Lab v4.7, circle-wire.js `SL`), moved where needed so nobody covers
 * the logs or the bonfire's flames, and so a member keeps their side as others join.
 */
export const SHEEP_SLOTS: Record<number, readonly (readonly [number, number, number, number])[]> = {
  1: [[8, 128, 104, 100]],
  2: [
    [8, 128, 104, 100],
    [188, 130, 100, 98],
  ],
  3: [
    [8, 128, 104, 100],
    [188, 130, 100, 98],
    [110, 84, 78, 72],
  ],
  4: [
    [8, 128, 104, 100],
    [188, 130, 100, 98],
    [52, 108, 70, 68],
    [176, 110, 70, 68],
  ],
  5: [
    [10, 134, 92, 90],
    [196, 136, 90, 88],
    [28, 106, 62, 60],
    [208, 108, 62, 60],
    [118, 92, 64, 62],
  ],
  6: [
    [10, 134, 92, 90],
    [196, 136, 90, 88],
    [8, 104, 58, 56],
    [232, 106, 58, 56],
    [76, 98, 60, 58],
    [160, 98, 60, 58],
  ],
}

/** Toast copy (the reference's). */
export const TOAST = {
  nudge: (name: string) => `Nudge sent to ${name}`,
  study: 'Finish one study to light your fire',
  litBy: (name: string) => `${name} lit the fire`,
  litNow: (name: string) => `${name} lit the fire!`,
  prayed: (author: string) => `${author} will see you prayed`,
  cheered: (author: string) => `${author} felt that`,
} as const
