// An in-memory fake of the Circle server functions (supabase/migrations/..._circle_fire.sql), for the web e2e harness
// and device proofs. It mirrors the SQL rules that the pgTAP tests pin down: one light per member and local day, one
// bleat per sender, target and day, one prayer or cheer per request, and the same read model. Errors carry the SQL's
// messages ('not allowed', 'bad day', 'already lit').

export type FakeMember = { id: string; name: string | null }
export type FakePerson = FakeMember & { in: boolean; counts: boolean; rest: boolean }

const NAMES = ['Ruth Miller', 'Rachel', 'Gideon', 'Naomi', 'Ezra', 'Lydia', 'Boaz', 'Hannah']
/** A circle as a word, one letter per person, me first: i in, o not yet, r resting, n joined today. */
export const crowd = (code: string, names: readonly (string | null)[] = NAMES): FakePerson[] =>
  [...code].map((c, i) => ({
    id: i ? `00000000-0000-4000-8000-0000000c0${i + 1}00` : '00000000-0000-4000-8000-000000000001',
    name: names[i],
    in: c === 'i',
    counts: c === 'i' || c === 'o',
    rest: c === 'r',
  }))
export type FakeRequest = {
  id: string
  userId: string
  body: string
  createdAt: string
  answeredAt?: string
}
type Enc = { from: string; request: string; kind: 'praying' | 'heart'; at: number }

export class FakeError extends Error {
  code = 'P0001'
}

const dayMs = 86_400_000
const parse = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))
const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const utcToday = () => parse(new Date().toISOString().slice(0, 10))

export function createCircleBackend(opts: {
  /** The signed-in member first, then the others in join order. */
  members: FakeMember[]
  caller: string
  circleId: string
  /** Who counts and who rests, as a server with the shared streak says it. Read on every answer, so a test can change it. */
  people?: FakePerson[]
  /** Member indexes that already lit tonight (at 7:40 am local of the day they are asked about). */
  lit?: number[]
  /** Days (before tonight) on which somebody lit, for "Day N together". */
  previousRun?: number
  requests?: FakeRequest[]
  /** Ids (members or not) that already prayed for / cheered a request. */
  prayedBy?: Record<string, string[]>
  cheeredBy?: Record<string, string[]>
  /** Fixed lit time, so screenshots are stable. Defaults to now. */
  litAtIso?: string
}) {
  const lights = new Map<string, { circle: string; at: string }>() // `${user}|${day}`
  const bleats = new Set<string>() // `${from}|${to}|${day}`
  const encs: Enc[] = []
  const requests = opts.requests ?? []
  let seq = 0
  const addEncs = (map: Record<string, string[]> | undefined, kind: Enc['kind']) => {
    for (const [request, users] of Object.entries(map ?? {}))
      for (const from of users) encs.push({ from, request, kind, at: seq++ })
  }
  addEncs(opts.prayedBy, 'praying')
  addEncs(opts.cheeredBy, 'heart')

  const seeded = new Set<string>()
  /** Lights seeded for a day the first time somebody asks about it (so any local day looks the same). */
  const seed = (day: string) => {
    if (seeded.has(day)) return
    seeded.add(day)
    for (const i of opts.lit ?? [])
      lights.set(`${opts.members[i].id}|${day}`, {
        circle: opts.circleId,
        at: opts.litAtIso ?? new Date().toISOString(),
      })
    for (let n = 1; n <= (opts.previousRun ?? 0); n++)
      lights.set(`${(opts.members[1] ?? opts.members[0]).id}|${fmt(parse(day) - n * dayMs)}`, {
        circle: opts.circleId,
        at: opts.litAtIso ?? new Date().toISOString(),
      })
  }

  const guardDay = (day: unknown): string => {
    if (typeof day !== 'string' || Math.abs(parse(day) - utcToday()) > dayMs)
      throw new FakeError('bad day')
    seed(day)
    return day
  }
  const isMember = (id: string) => opts.members.some((m) => m.id === id)
  const nameOf = (id: string) => opts.members.find((m) => m.id === id)?.name ?? null
  const count = (request: string, kind: Enc['kind']) =>
    encs.filter((e) => e.request === request && e.kind === kind).length
  const did = (request: string, kind: Enc['kind']) =>
    encs.some((e) => e.request === request && e.kind === kind && e.from === opts.caller)

  function tonight(day: string) {
    const lit = (d: string) => [...lights.keys()].some((k) => k.endsWith(`|${d}`))
    let run = 0
    let d = lit(day) ? parse(day) : parse(day) - dayMs
    for (; lit(fmt(d)); d -= dayMs) run++
    const unprayed = requests
      .filter((r) => r.userId !== opts.caller && !r.answeredAt && !did(r.id, 'praying'))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const card = unprayed[0]
    const answered = requests
      .filter((r) => r.userId !== opts.caller && r.answeredAt)
      .sort((a, b) => (b.answeredAt as string).localeCompare(a.answeredAt as string))[0]
    return {
      circleId: opts.circleId,
      memberCount: opts.members.length,
      streak: lit(day) ? run : run + 1,
      members: opts.members.map((m, i) => {
        const l = lights.get(`${m.id}|${day}`)
        const p = opts.people?.find((x) => x.id === m.id)
        return {
          userId: m.id,
          displayName: m.name,
          joinedAt: `2026-12-0${i + 1}T00:00:00Z`,
          lit: !!l,
          litAt: l?.at ?? null,
          nudged: bleats.has(`${opts.caller}|${m.id}|${day}`),
          ...(p && { counts: p.counts || !!l, rest: p.rest && !l }),
        }
      }),
      prayer: card && {
        id: card.id,
        body: card.body,
        userId: card.userId,
        authorName: nameOf(card.userId),
        prayedCount: count(card.id, 'praying'),
        prayerUserIds: encs
          .filter((e) => e.request === card.id && e.kind === 'praying')
          .map((e) => e.from),
        newCount: unprayed.length,
      },
      praise: answered && {
        id: answered.id,
        body: answered.body,
        userId: answered.userId,
        authorName: nameOf(answered.userId),
        cheerCount: count(answered.id, 'heart'),
        cheered: did(answered.id, 'heart'),
      },
    }
  }

  const shared: Record<string, unknown>[] = []

  /** Same signature as supabase.rpc(fn, args). Throws FakeError for the SQL's `raise exception`s. */
  function rpc(fn: string, args: Record<string, unknown>): unknown {
    switch (fn) {
      case 'circle_tonight':
        return tonight(guardDay(args.p_day))
      case 'light_circle_fire': {
        const day = guardDay(args.p_day)
        const key = `${opts.caller}|${day}`
        const inserted = !lights.has(key)
        if (inserted) lights.set(key, { circle: opts.circleId, at: new Date().toISOString() })
        return {
          lit: true,
          inserted,
          count: [...lights.keys()].filter((k) => k.endsWith(`|${day}`)).length,
        }
      }
      case 'bleat_circle_member': {
        const day = guardDay(args.p_day)
        const to = String(args.p_to)
        if (to === opts.caller || !isMember(to)) throw new FakeError('not allowed')
        if (lights.has(`${to}|${day}`)) throw new FakeError('already lit')
        const key = `${opts.caller}|${to}|${day}`
        const inserted = !bleats.has(key)
        bleats.add(key)
        return { inserted }
      }
      case 'pray_for_request':
      case 'cheer_praise': {
        const kind = fn === 'pray_for_request' ? 'praying' : 'heart'
        const r = requests.find((q) => q.id === args.p_request)
        if (!r || r.userId === opts.caller || (kind === 'heart' && !r.answeredAt))
          throw new FakeError('not allowed')
        const inserted = !did(r.id, kind)
        if (inserted) encs.push({ from: opts.caller, request: r.id, kind, at: seq++ })
        return { inserted, count: count(r.id, kind) }
      }
      case 'circle_wall':
        // (no 14-day cut: the sample posts have fixed dates)
        return [...requests]
          .sort((a, b) => (b.answeredAt ?? b.createdAt).localeCompare(a.answeredAt ?? a.createdAt))
          .map((r) => {
            const kind = r.answeredAt ? 'heart' : 'praying'
            return {
              id: r.id,
              board: r.answeredAt ? 'praise' : 'prayer',
              body: r.body,
              userId: r.userId,
              authorName: nameOf(r.userId),
              count: count(r.id, kind),
              userIds: encs.filter((e) => e.request === r.id && e.kind === kind).map((e) => e.from),
              done: did(r.id, kind),
            }
          })
      case 'post_circle_prayer': {
        if (requests.some((r) => r.id === args.p_id)) return { inserted: false }
        const now = new Date().toISOString()
        requests.push({
          id: String(args.p_id),
          userId: opts.caller,
          body: String(args.p_body),
          createdAt: now,
          answeredAt: args.p_kind === 'praise' ? now : undefined,
        })
        return { inserted: true }
      }
      case 'circle_feed': {
        const at = new Date().toISOString()
        const said = (i: number) => ({
          userId: opts.members[i].id,
          name: nameOf(opts.members[i].id),
          at,
        })
        return {
          alone: opts.members.length < 2,
          items: [
            ...shared,
            { kind: 'lit', ...said(1), n: 13 },
            { kind: 'studied', ...said(1) },
            { kind: 'joined', ...said(2) },
          ],
        }
      }
      case 'share_circle_note':
        shared.unshift({
          kind: 'note',
          userId: opts.caller,
          name: nameOf(opts.caller),
          at: new Date().toISOString(),
          noteId: args.p_id,
          book: args.p_book,
          chapter: args.p_chapter,
          verses: args.p_verses,
          body: args.p_body,
        })
        return { shared: true }
      case 'delete_circle_note': {
        const i = shared.findIndex((n) => n.noteId === args.p_note)
        if (i >= 0) shared.splice(i, 1)
        return { deleted: i >= 0 }
      }
      default:
        throw new FakeError(`unknown function ${fn}`)
    }
  }

  /** Another member lights their fire (what the realtime channel would deliver): for tests and audits. */
  const lightFor = (index: number, day: string) => {
    seed(day)
    lights.set(`${opts.members[index].id}|${day}`, {
      circle: opts.circleId,
      at: new Date().toISOString(),
    })
  }
  /** The circle is these people from now on: someone joins, leaves, or studies. */
  const setPeople = (people: FakePerson[]) => {
    opts.people = people
    opts.members = people
    opts.lit = people.flatMap((p, i) => (p.in ? [i] : []))
    for (const day of seeded) for (const m of people) lights.delete(`${m.id}|${day}`)
    seeded.clear()
  }
  return Object.assign(rpc, { lightFor, setPeople })
}

/** The Circle reference's sample circle (docs/circle-reference/screens/01): four of six lit, a prayer and an answered prayer. */
export const referenceMembers = (callerId: string): FakeMember[] =>
  ['You', 'Rachel', 'Gideon', 'Naomi', 'Ezra', 'Lydia'].map((name, i) => ({
    id: i === 0 ? callerId : `00000000-0000-4000-8000-0000000c0${i + 1}00`,
    name,
  }))

export function referenceCircle(opts: {
  circleId: string
  callerId: string
  lit?: number[]
  litAtIso?: string
  /** A smaller circle: the first N of the six. */
  size?: number
  people?: FakePerson[]
  requests?: FakeRequest[]
}) {
  const members = opts.people ?? referenceMembers(opts.callerId).slice(0, opts.size ?? 6)
  const [, RACHEL, GIDEON, NAOMI, EZRA, LYDIA] = members.map((m) => m.id)
  const ghost = '00000000-0000-4000-8000-00000000f001'
  return createCircleBackend({
    members,
    caller: opts.callerId,
    circleId: opts.circleId,
    people: opts.people,
    lit: opts.people?.flatMap((p, i) => (p.in ? [i] : [])) ?? opts.lit ?? [0, 1, 2, 3],
    previousRun: 11,
    litAtIso: opts.litAtIso,
    requests: opts.requests ?? [
      {
        id: 'req-exam',
        userId: RACHEL,
        body: 'Pray for my exam on Friday, I’m nervous but trusting.',
        createdAt: '2026-12-18T12:00:00Z',
      },
      {
        id: 'req-talk',
        userId: NAOMI,
        body: 'Wisdom for a hard conversation with my sister.',
        createdAt: '2026-12-17T12:00:00Z',
      },
      {
        id: 'req-job',
        userId: GIDEON,
        body: 'Got the job! God opened the door.',
        createdAt: '2026-12-10T12:00:00Z',
        answeredAt: '2026-12-19T09:00:00Z',
      },
    ],
    prayedBy: { 'req-exam': [GIDEON, NAOMI, LYDIA] },
    cheeredBy: { 'req-job': [RACHEL, NAOMI, EZRA, LYDIA, ghost] },
  })
}
