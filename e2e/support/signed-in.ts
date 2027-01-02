import type { Page } from '@playwright/test'
import { referenceCircle, FakeError, type FakePerson, type FakeRequest } from './circle-backend'
import { classicContent } from '../../apps/mobile/jest.content'
import type { ContentRows } from '../../apps/mobile/src/lib/content'
import { study as studied, type StreakBackend } from './streak-backend'

// Fakes the signed-in backend for the exported web build: session, REST rows and passage text, all at the
// network layer. Shared by screens.spec.ts and quests-audit.spec.ts.

export const SUPABASE = 'http://127.0.0.1:54321'
export const USER = '00000000-0000-4000-8000-000000000001'
export const PARTNER = '00000000-0000-4000-8000-000000000002'
export const CIRCLE = '00000000-0000-4000-8000-0000000000c1'
export const CIRCLE_STUDY = '00000000-0000-4000-8000-0000000000c5'
export const STUDY = '00000000-0000-4000-8000-0000000000a1'

export const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
// HS256 header → supabase-js verifies via GET /auth/v1/user (mocked below), not a JWKS.
export const exp = Math.floor(Date.now() / 1000) + 3600 * 24
export const ACCESS_TOKEN = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER, aud: 'authenticated', role: 'authenticated', exp })}.sig`
export const SESSION = {
  access_token: ACCESS_TOKEN,
  refresh_token: 'refresh',
  token_type: 'bearer',
  expires_in: 3600 * 24,
  expires_at: exp,
  user: { id: USER, aud: 'authenticated', role: 'authenticated', email: 'ruth@example.com' },
}

export const localIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Today is day 3. Asked for each time: a run may cross midnight. */
export const startedOn = () => localIso(new Date(Date.now() - 2 * 86_400_000))
export const TOTAL_DAYS = 7
export const DAYS = Array.from({ length: TOTAL_DAYS }, (_, i) => ({
  id: `day-${i + 1}`,
  study_id: STUDY,
  day_number: i + 1,
  title: `Day ${i + 1}`,
  book_id: 'JHN',
  chapter: i + 1,
  verse_start: 1,
  verse_end: 5,
  read_minutes: 3,
  question: 'What stands out to you in this passage?',
}))
export const PROFILES = [
  { id: USER, display_name: 'Ruth Miller', avatar_url: null },
  { id: PARTNER, display_name: 'Caleb Stone', avatar_url: null },
]
export const CIRCLE_ROW = {
  id: CIRCLE,
  name: 'Sunday Flock',
  invite_code: 'F3A9C1',
  created_by: USER,
  created_at: '2026-01-01T00:00:00Z',
  goal_days_per_week: 5,
  stakes_label: null,
}

export const pageErrors = new WeakMap<Page, string[]>()

/**
 * What the fake server holds for the Study tab: plan progress, the reading log (key "day:BOOK:chapter"), highlights and
 * notes (key "BOOK:chapter:verse"), the seconds read, and how many times each study RPC was called. Lives across reloads.
 */
export type StudyBackend = {
  plans: Map<string, { active: boolean; completed: number[]; started_on: string }>
  log: Map<
    string,
    {
      day: string
      book_id: string
      chapter: number
      plan_id: string | null
      plan_day: number | null
    }
  >
  highlights: Map<string, string>
  notes: Map<string, string>
  secs: number
  rpcs: string[]
}

/** What the fake server holds for Today: finished goals ("day:goal") and the heart weather per day. Lives across reloads. */
export type TodayBackend = {
  goals: Set<string>
  weather: Map<string, number>
  rpcs: string[]
  study: StudyBackend
  /** `journal_entries` rows by id. */
  journal: Map<string, Record<string, unknown>>
  sessions: SessionsBackend
  /** Gifts for the pasture by ref, like the table pasture_gifts; null: a server without that migration. */
  gifts: GiftsBackend | null
  /** What claim_weekly_quests counts, and the farm's row. */
  weekly: Record<'read-word' | 'pray' | 'circle-fire', number>
  farm: { day: number; farm_day: number; chapter: number; mixed: number } | null
  /** The table sheep_clothes; null: a server without that migration. */
  clothes: ClothesBackend | null
  /** What season_open answers; null: a server without that migration. */
  season: SeasonBackend | null
  /** What streak_open answers; null: a server without that migration. */
  streak: StreakBackend | null
  /** What is published; null: a server without the content tables. */
  content: ContentRows | null
  /** My partner's open prayer request. */
  request: string | null
  /** profiles.sheep_look as last written, checked like the SQL trigger does. */
  look: Record<string, unknown> | null
}
export type SeasonBackend = {
  season: {
    id: string
    title: string
    starts: string
    ends: string
    stops: number
    rewards: (Record<string, number> | { wear: string })[]
    levels: { need: number; gift: Record<string, number> }[]
    look?: string
  } | null
  days: number
  got: number[]
  total: number
  /** The one that begins within a week (migration 20261228150000). */
  next?: SeasonBackend['season']
}
/** The first season as it ships, `left` ms before its end. */
export const roadToBethlehem = (
  over: Partial<SeasonBackend> = {},
  left = 9.9 * 86_400_000,
): SeasonBackend => ({
  season: {
    id: 'road-to-bethlehem-2026',
    title: 'The Road to Bethlehem',
    starts: new Date(Date.now() + left - 21 * 86_400_000).toISOString(),
    ends: new Date(Date.now() + left).toISOString(),
    stops: 14,
    rewards: [
      { coins: 20 },
      { coins: 40 },
      { rich: 3 },
      { coins: 60 },
      { starlantern: 1 },
      { coins: 80 },
      { wear: 'neck:wreath' },
      { coins: 100 },
      { rich: 3 },
      { manger: 1 },
      { coins: 120 },
      { rich: 5 },
      { coins: 150 },
      { wear: 'hat:star' },
    ],
    levels: [
      { need: 30, gift: { coins: 50 } },
      { need: 100, gift: { rich: 5 } },
      { need: 300, gift: { coins: 100 } },
    ],
  },
  days: 7,
  got: [1, 2, 3],
  total: 62,
  ...over,
})
/** A circle on a server where its owner can change it (migration 20261227140000). Read on every answer, so a test can change it. */
export type OwnerBackend = {
  row: { name: string; invite_code: string; open: boolean }
  people: FakePerson[]
  owner: string
  /** I am not in it any more. */
  gone: boolean
  news: 'removed' | 'owner' | null
}
export const ownedCircle = (
  people: FakePerson[],
  over: Partial<OwnerBackend> = {},
): OwnerBackend => ({
  row: { name: CIRCLE_ROW.name, invite_code: CIRCLE_ROW.invite_code, open: true },
  people,
  owner: USER,
  gone: false,
  news: null,
  ...over,
})
export type ClothesBackend = { kind: string; id: string; source: string }[]
export type FakeGift = {
  source: string
  contents: Record<string, number>
  created_at: string
  claimed_at: string | null
}
export type GiftsBackend = Map<string, FakeGift>
/** Like SQL give_gift: once per ref. */
export const give = (
  gifts: GiftsBackend,
  source: string,
  ref: string,
  contents: FakeGift['contents'],
) => {
  if (gifts.has(ref)) return 0
  gifts.set(ref, { source, contents, created_at: new Date().toISOString(), claimed_at: null })
  return 1
}

/**
 * What the fake server holds for guided sessions (SQL `complete_guided_session`): finished sessions ("day:id"), Resume
 * points, the prayers posted to the Circle, and how many times each RPC was called.
 */
export type SessionsBackend = {
  done: Set<string>
  progress: Map<string, { step: number; ctx: Record<string, unknown> }>
  prayers: { id: string; whoId: string | null }[]
  rpcs: string[]
}

/** Fakes the signed-in backend. `done`: I already finished today and so did my partner. */
export async function signIn(
  page: Page,
  {
    done = false,
    noCircle = false,
    circle,
    study,
    gifts = true,
    clothes,
    season = null,
    streak = null,
    owned,
    content = classicContent(),
    request = null,
    plans = [],
  }: {
    done?: boolean
    noCircle?: boolean
    /** Rewards are gifts for the pasture (migrations 20261225130000 and 20261227120000). False: a server without them. */
    gifts?: boolean
    /** Tabitha's shop is open (migration 20261225140000) and these are owned: "hat:beanie:gift". Without it everything is free. */
    clothes?: string[]
    /** The global season (migration 20261225150000). Without it the tab keeps its old card. */
    season?: SeasonBackend | null
    /** The shared streak (migration 20261225160000). Without it the personal one, as before. */
    streak?: StreakBackend | null
    /** The owner's functions and the news. Without it a server without them. */
    owned?: OwnerBackend
    /** The quests that are published (migration 20261227130000): the first set, unless said. */
    content?: ContentRows | null
    /** The rows of reading_plans with their days (migration 20261228150000). None: the app's own four. */
    plans?: object[]
    /** The first line of Caleb's open prayer request, which makes the Circle quest. */
    request?: string | null
    /** Starts the Study tab on day N of the Psalms plan (days before it done), as the lab draws it. */
    study?: { psalmsDay?: number }
    /** Fakes the Circle tab's server functions with the reference circle; `lit` = member indexes lit tonight. */
    circle?: {
      lit?: number[]
      size?: number
      /** Any circle (crowd), instead of the reference one. */
      people?: FakePerson[]
      requests?: FakeRequest[]
      /** circle_tonight answers like a database that lacks the function (404 PGRST202) this many times first. */
      tonightFails?: number
      onBackend?: (b: ReturnType<typeof referenceCircle>) => void
    }
  } = {},
): Promise<TodayBackend> {
  const backend: TodayBackend = {
    goals: new Set(),
    weather: new Map(),
    rpcs: [],
    study: {
      plans: new Map(),
      log: new Map(),
      highlights: new Map(),
      notes: new Map(),
      secs: 0,
      rpcs: [],
    },
    sessions: { done: new Set(), progress: new Map(), prayers: [], rpcs: [] },
    journal: new Map(),
    gifts: gifts ? new Map() : null,
    weekly: { 'read-word': 0, pray: 0, 'circle-fire': 0 },
    farm: null,
    clothes:
      clothes?.map((c) => {
        const [kind, id, source = 'shop'] = c.split(':')
        return { kind, id, source }
      }) ?? null,
    season,
    streak,
    content,
    request,
    look: null,
  }
  if (study?.psalmsDay)
    backend.study.plans.set('psalms-30', {
      active: true,
      started_on: '2026-12-01',
      completed: Array.from({ length: study.psalmsDay - 1 }, (_, i) => i + 1),
    })
  const today = DAYS[2]
  let joined = false // flips once the user joins a circle through the fake backend
  const errors: string[] = []
  pageErrors.set(page, errors)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(
    (session) => localStorage.setItem('sb-127-auth-token', JSON.stringify(session)),
    SESSION,
  )

  const circleRpc = circle
    ? referenceCircle({
        circleId: CIRCLE,
        callerId: USER,
        lit: circle.lit,
        size: circle.size,
        people: circle.people,
        requests: circle.requests,
        litAtIso: new Date(new Date().setHours(7, 40, 0, 0)).toISOString(),
      })
    : null
  if (circleRpc) circle?.onBackend?.(circleRpc)
  let failsLeft = circle?.tonightFails ?? 0
  const completion = (user: string) => ({
    user_id: user,
    circle_study_id: CIRCLE_STUDY,
    day_number: today.day_number,
    completed_at: new Date().toISOString(),
  })
  const tables: Record<string, (select: string) => unknown> = {
    circle_members: (select) =>
      (noCircle || owned?.gone) && !joined
        ? []
        : select.startsWith('circle:')
          ? [{ circle: { ...CIRCLE_ROW, ...owned?.row } }]
          : ((owned?.people ?? circle?.people)?.map((p) => p.id) ?? [USER, PARTNER]).map((u) => ({
              circle_id: CIRCLE,
              user_id: u,
              role: u === (owned?.owner ?? USER) ? 'owner' : 'member',
              joined_at: '2026-01-01T00:00:00Z',
            })),
    circle_news: () => (owned?.news ? [{ kind: owned.news }] : []),
    profiles: () =>
      (owned?.people ?? circle?.people)?.map((p) => ({
        id: p.id,
        display_name: p.name,
        avatar_url: null,
      })) ?? PROFILES,
    circle_studies: () => [
      {
        id: CIRCLE_STUDY,
        circle_id: CIRCLE,
        study_id: STUDY,
        started_on: startedOn(),
        status: 'active',
        study: {
          id: STUDY,
          slug: 'john',
          title: 'Gospel of John',
          description: '',
          total_days: TOTAL_DAYS,
          days: DAYS,
        },
      },
    ],
    day_completions: () => (done ? [completion(USER), completion(PARTNER)] : [completion(PARTNER)]),
    reading_plans: () => plans,
    reading_plan_progress: () =>
      [...backend.study.plans].map(([plan_id, p]) => ({
        plan_id,
        started_on: p.started_on,
        active: p.active,
        completed_days: p.completed,
      })),
    reading_log: (select) =>
      select === 'day'
        ? [...backend.study.log.values()].map((r) => ({ day: r.day }))
        : [...backend.study.log.values()],
    highlights: () =>
      [...backend.study.highlights].map(([k, color]) => {
        const [book_id, chapter, verse] = k.split(':')
        return { book_id, chapter: Number(chapter), verse: Number(verse), color }
      }),
    verse_notes: () =>
      [...backend.study.notes].map(([k, body]) => {
        const [book_id, chapter, verse] = k.split(':')
        return { book_id, chapter: Number(chapter), verse: Number(verse), body }
      }),
    guided_session_completions: () =>
      [...backend.sessions.done].map((k) => ({
        day: k.split(':')[0],
        session_id: k.split(':')[1],
      })),
    guided_session_progress: () =>
      [...backend.sessions.progress].map(([k, p]) => ({
        day: k.split(':')[0],
        session_id: k.split(':')[1],
        step: p.step,
        ctx: p.ctx,
      })),
    daily_goal_completions: () =>
      [...backend.goals].map((k) => ({ day: k.split(':')[0], goal_key: k.split(':')[1] })),
    pasture_gifts: () => [...(backend.gifts ?? [])].reverse().map(([ref, g]) => ({ ref, ...g })),
    sheep_clothes: () => backend.clothes ?? [],
    content_daily: () => backend.content?.daily ?? [],
    content_weekly: () => backend.content?.weekly ?? [],
    prayer_requests: () =>
      backend.request
        ? [
            {
              id: 'req-caleb',
              circle_id: CIRCLE,
              user_id: PARTNER,
              body: backend.request,
              answered_at: null,
              created_at: new Date().toISOString(),
              encouragements: [],
            },
          ]
        : [],
    pasture_farms: () => (backend.farm ? [backend.farm] : []),
    daily_heart_weather: (_select) =>
      [...backend.weather].map(([day, weather]) => ({ day, weather })),
    reflections: () => [
      {
        id: 'r1',
        user_id: PARTNER,
        circle_id: CIRCLE,
        circle_study_id: CIRCLE_STUDY,
        day_number: today.day_number,
        book_id: 'JHN',
        chapter: today.chapter,
        verse: 1,
        body: 'The Word being with God from the start makes me trust him more.',
        visibility: 'circle',
        created_at: new Date().toISOString(),
        encouragements: [],
      },
    ],
  }

  await page.route(`${SUPABASE}/**`, (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown) =>
      route.fulfill({ json: body, headers: { 'access-control-allow-origin': '*' } })
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      })
    if (url.pathname === '/auth/v1/user') return json(SESSION.user)
    if (url.pathname === '/rest/v1/journal_entries') {
      if (route.request().method() !== 'POST') return json([...backend.journal.values()])
      for (const row of [route.request().postDataJSON()].flat()) backend.journal.set(row.id, row)
      return json([])
    }
    const rpcName = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)/)?.[1]
    if (
      circleRpc &&
      rpcName &&
      /^(circle_tonight|light_circle_fire|bleat_circle_member|pray_for_request|cheer_praise|circle_wall|post_circle_prayer|circle_feed|share_circle_note|delete_circle_note)$/.test(
        rpcName,
      )
    ) {
      if (rpcName === 'circle_tonight' && failsLeft > 0) {
        failsLeft--
        return route.fulfill({
          status: 404,
          json: {
            code: 'PGRST202',
            message: 'Could not find the function public.circle_tonight(p_day)',
          },
          headers: { 'access-control-allow-origin': '*' },
        })
      }
      try {
        return json(circleRpc(rpcName, route.request().postDataJSON() ?? {}))
      } catch (e) {
        if (!(e instanceof FakeError)) throw e
        return route.fulfill({
          status: 400,
          json: { message: e.message, code: e.code },
          headers: { 'access-control-allow-origin': '*' },
        })
      }
    }
    const missing = (code: string) =>
      route.fulfill({
        status: 404,
        json: { code, message: 'Could not find it in the schema cache' },
        headers: { 'access-control-allow-origin': '*' },
      })
    if (owned && url.pathname === '/rest/v1/circle_news' && route.request().method() === 'PATCH')
      owned.news = null
    if (/^(rename_circle|refresh_invite_code|set_circle_open)$/.test(rpcName ?? '')) {
      if (!owned) return missing('PGRST202')
      const a = (route.request().postDataJSON() ?? {}) as { p_name?: string; p_open?: boolean }
      if (rpcName === 'rename_circle') owned.row.name = a.p_name ?? ''
      if (rpcName === 'refresh_invite_code') owned.row.invite_code = 'C0DE000002'
      if (rpcName === 'set_circle_open') owned.row.open = !!a.p_open
      return json({ ...CIRCLE_ROW, ...owned.row })
    }
    if (rpcName === 'streak_open' || rpcName === 'repair_streak') {
      const s = backend.streak
      if (!s) return missing('PGRST202')
      if (rpcName === 'repair_streak') s.repairs--
      if (rpcName === 'repair_streak') s.mend()
      s.see((route.request().postDataJSON() as { p_seen?: Record<string, string> }).p_seen ?? {})
      return json(s.answer())
    }
    if (/^complete_(reading|guided_session|daily_goal)$/.test(rpcName ?? ''))
      studied(backend.streak)
    if (rpcName?.startsWith('season_')) {
      const s = backend.season
      if (!s) return missing('PGRST202')
      if (rpcName === 'season_collect') {
        const { p_stop: n } = route.request().postDataJSON() as { p_stop: number }
        if (!s.season || n > s.days)
          return route.fulfill({
            status: 400,
            json: { code: 'P0001', message: 'bad stop' },
            headers: { 'access-control-allow-origin': '*' },
          })
        if (!s.got.includes(n)) {
          s.got = [...s.got, n]
          const gift = s.season.rewards[n - 1]
          if ('wear' in gift) {
            const [kind, id] = String(gift.wear).split(':')
            backend.clothes?.push({ kind, id, source: 'reward' })
          } else if (backend.gifts)
            give(backend.gifts, 'season', `season:${s.season.id}:${n}`, gift)
        }
      }
      return json(s)
    }
    if (!backend.gifts && rpcName === 'claim_weekly_quests') return missing('PGRST202')
    if (!backend.gifts && url.pathname === '/rest/v1/pasture_gifts') return missing('PGRST205')
    if (!backend.content && /^\/rest\/v1\/content_/.test(url.pathname)) return missing('PGRST205')
    if (rpcName === 'content_days')
      return backend.content ? json(backend.content.daily) : missing('PGRST202')
    if (!backend.clothes && url.pathname === '/rest/v1/sheep_clothes') return missing('PGRST205')
    if (url.pathname === '/rest/v1/profiles' && route.request().method() === 'PATCH') {
      const { sheep_look: look } = route.request().postDataJSON() as {
        sheep_look?: TodayBackend['look']
      }
      if (look)
        for (const kind of ['hat', 'glasses', 'neck'])
          if (
            backend.clothes &&
            !backend.clothes.some((c) => c.kind === kind && c.id === look[kind])
          )
            look[kind] = 'none'
      backend.look = look ?? backend.look
      return json([])
    }
    if (rpcName === 'claim_weekly_quests') {
      const now = new Date(),
        back = now.getDay() === 0 && now.getHours() < 18 ? 7 : now.getDay()
      const week = localIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back))
      const more = backend.content && { gratitude: 0, verse: 0, question: 0 }
      return json({ week, n: { ...more, ...backend.weekly } })
    }
    if (backend.gifts && rpcName === 'claim_quest_crate') {
      const a = route.request().postDataJSON() as { p_day: string; p_tier: number }
      return json(give(backend.gifts, 'quest', `crate:${a.p_day}:${a.p_tier}`, { mixed: 1 }))
    }
    if (rpcName === 'reading_tick') {
      if (!backend.gifts) return missing('PGRST202')
      const a = route.request().postDataJSON() as { p_day: string; p_spans: [number, number][] }
      const secs = a.p_spans.reduce((n, [from, to]) => n + from - to, backend.study.secs)
      backend.study.secs = secs
      const gave =
        Math.round(secs) >= 180
          ? give(backend.gifts, 'reading', `minutes:${a.p_day}:1`, { mixed: 1 })
          : 0 // the first step is enough here
      return json({ secs: Math.floor(secs), gave })
    }
    if (url.pathname === '/rest/v1/rpc/join_circle') {
      joined = true
      return json(CIRCLE_ROW)
    }
    if (rpcName === 'start_reading_plan' || rpcName === 'complete_reading') {
      const a = route.request().postDataJSON() as {
        p_plan: string
        p_day: string
        p_book?: string
        p_chapter?: number
        p_plan_day?: number
      }
      const st = backend.study
      st.rpcs.push(rpcName)
      if (rpcName === 'start_reading_plan') {
        for (const p of st.plans.values()) p.active = false
        const cur = st.plans.get(a.p_plan)
        st.plans.set(a.p_plan, {
          active: true,
          started_on: a.p_day,
          completed: cur?.completed ?? [],
        })
        return json(null)
      }
      const key = `${a.p_day}:${a.p_book}:${a.p_chapter}`
      if (!st.log.has(key))
        st.log.set(key, {
          day: a.p_day,
          book_id: a.p_book ?? '',
          chapter: a.p_chapter ?? 0,
          plan_id: a.p_plan ?? null,
          plan_day: a.p_plan_day ?? null,
        })
      if (a.p_plan && a.p_plan_day) {
        const cur = st.plans.get(a.p_plan) ?? { active: false, started_on: a.p_day, completed: [] }
        if (!cur.completed.includes(a.p_plan_day))
          cur.completed = [...cur.completed, a.p_plan_day].sort((x, y) => x - y)
        st.plans.set(a.p_plan, cur)
      }
      return json(0) // time gives, not chapters
    }
    if (rpcName === 'complete_guided_session' || rpcName === 'save_session_progress') {
      const a = route.request().postDataJSON() as {
        p_day: string
        p_session: string
        p_ctx?: Record<string, unknown>
        p_step?: number
      }
      const ss = backend.sessions
      ss.rpcs.push(rpcName)
      const key = `${a.p_day}:${a.p_session}`
      if (rpcName === 'save_session_progress') {
        if (!ss.done.has(key)) ss.progress.set(key, { step: a.p_step ?? 0, ctx: a.p_ctx ?? {} })
        return json(null)
      }
      if (ss.done.has(key)) return json({ inserted: false, seeds: 0 }) // idempotent: a repeat pays nothing
      ss.done.add(key)
      ss.progress.delete(key)
      const goal = ({ read: 'read', pray: 'pray', love: 'love' } as Record<string, string>)[
        a.p_session
      ]
      let seeds = 0
      if (goal) {
        // The same row complete_daily_goal writes: whichever reaches the server first pays, the other pays nothing.
        if (!backend.goals.has(`${a.p_day}:${goal}`)) {
          backend.goals.add(`${a.p_day}:${goal}`)
          seeds = backend.gifts
            ? give(backend.gifts, 'goal', `goal:${a.p_day}:${goal}`, { mixed: 1 })
            : 0
        }
      } else if (backend.gifts) {
        seeds = give(backend.gifts, 'session', `session:${key}`, { mixed: 1 })
      }
      if (a.p_session === 'pray' || a.p_session === 'qc')
        ss.prayers.push({ id: a.p_session, whoId: (a.p_ctx?.whoId as string) ?? null })
      return json({ inserted: true, seeds })
    }
    const rpc = url.pathname.match(
      /^\/rest\/v1\/rpc\/(complete_daily_goal|set_heart_weather)$/,
    )?.[1]
    if (rpc) {
      const args = route.request().postDataJSON() as {
        p_day: string
        p_goal?: string
        p_weather?: number
      }
      backend.rpcs.push(rpc)
      if (rpc === 'set_heart_weather') {
        backend.weather.set(args.p_day, args.p_weather ?? 0)
        return json(null)
      }
      const key = `${args.p_day}:${args.p_goal}`
      backend.goals.add(key)
      return json(backend.gifts ? give(backend.gifts, 'goal', `goal:${key}`, { mixed: 1 }) : 0)
    }
    const table = url.pathname.match(/^\/rest\/v1\/(\w+)/)?.[1]
    const method = route.request().method()
    if (table === 'highlights' || table === 'verse_notes') {
      const store = table === 'highlights' ? backend.study.highlights : backend.study.notes
      if (method === 'POST') {
        const row = route.request().postDataJSON() as {
          book_id: string
          chapter: number
          verse: number
          color?: string
          body?: string
        }
        store.set(`${row.book_id}:${row.chapter}:${row.verse}`, (row.color ?? row.body) as string)
        return route.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' } })
      }
      if (method === 'DELETE') {
        const q = (k: string) => url.searchParams.get(k)?.replace(/^eq\./, '')
        store.delete(`${q('book_id')}:${q('chapter')}:${q('verse')}`)
        return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
      }
    }
    if (table === 'reading_log' && method === 'HEAD')
      return route.fulfill({
        status: 200,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-expose-headers': 'content-range',
          'content-range': `*/${backend.study.log.size}`,
        },
      })
    if (!table || method !== 'GET') return json([])
    let rows = (tables[table]?.(url.searchParams.get('select') ?? '') ?? []) as unknown[]
    const who = url.searchParams.get('user_id')
    if (table === 'reflections' && who)
      rows = (rows as { user_id: string }[]).filter(
        (r) => (r.user_id === who.replace(/^n?eq\./, '')) === who.startsWith('eq.'),
      )
    // The streak history asks for my own completions only (`user_id=eq.<me>`); everything else ignores the filter.
    const owner = url.searchParams.get('user_id')?.replace(/^eq\./, '')
    if (table === 'day_completions' && owner)
      rows = rows.filter((r) => (r as { user_id: string }).user_id === owner)
    if (table === 'pasture_gifts' && url.searchParams.get('claimed_at') === 'is.null')
      rows = rows.filter((r) => !(r as FakeGift).claimed_at)
    // .single() asks for one object; everything else (incl. maybeSingle) takes an array.
    const wantsObject = route.request().headers()['accept']?.includes('vnd.pgrst.object')
    return json(wantsObject ? rows[0] : rows)
  })
  return backend
}
