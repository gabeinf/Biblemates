// Screenshots every /onboarding/<n> route (found on disk) plus a "/" smoke route.
// Fails if a page throws, logs a console error, hits the not-found screen, or renders blank.
import { expect, test, type Page } from '@playwright/test'
import { readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const APP_DIR = join(__dirname, '..', 'apps', 'mobile', 'src', 'app')

/** Finds files like app/(auth)/onboarding/3.tsx and returns '/onboarding/3' (route groups stripped). */
function onboardingRoutes(): { path: string; name: string }[] {
  const found: { path: string; name: string; n: number }[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      const m = entry.name.match(/^(\d+)\.tsx$/)
      if (entry.isFile() && m && full.split(sep).at(-2) === 'onboarding') {
        const segments = relative(APP_DIR, full).split(sep).slice(0, -1)
        const urlDir = segments.filter((s) => !/^\(.*\)$/.test(s)).join('/')
        const n = Number(m[1])
        found.push({ path: `/${urlDir}/${n}`, name: `onboarding-${String(n).padStart(2, '0')}`, n })
      }
    }
  }
  walk(APP_DIR)
  return found.sort((a, b) => a.n - b.n)
}

// Named (non-numbered) onboarding steps. The join branch opens through its deep link so
// the screenshot shows the code prefilled.
const NAMED_ROUTES = [{ path: '/onboarding/join?code=f3a9c1', name: 'onboarding-join' }]

const routes = [{ path: '/', name: 'smoke-root' }, ...onboardingRoutes(), ...NAMED_ROUTES]

// Steps that move on by themselves after a moment (none today: the intro waits for Continue).
// The page clock is frozen once they render so the screenshot shows the step itself.
const AUTO_ADVANCE = new Set<string>()
// Long enough for the native-splash overlay to fade out, and shorter than the step's own timer.
const AUTO_ADVANCE_SETTLE_MS = 1000

for (const route of routes) {
  test(`${route.path} renders`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`)
    })

    const visited: string[] = []
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname)
    })

    const autoAdvance = AUTO_ADVANCE.has(route.path)
    if (autoAdvance) await page.clock.install()

    await page.goto(route.path, { waitUntil: 'networkidle' })

    if (route.path === '/') {
      // A cold launch shows the intro first; Continue sends a new user to the hook (02).
      await expect
        .poll(() => visited, { message: 'launch never showed the intro' })
        .toContain('/onboarding/1')
      await page.getByRole('button', { name: 'Continue' }).click()
      await expect
        .poll(() => new URL(page.url()).pathname, {
          message: 'Continue never moved on',
          timeout: 10_000,
        })
        .toBe('/onboarding/2')
    }

    if (autoAdvance) {
      await page.locator('#root').getByText(/\S/).first().waitFor()
      // pauseAt can't go backwards, so aim just past "now" (time still runs until it lands).
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 50))
      await page.clock.runFor(AUTO_ADVANCE_SETTLE_MS)
      expect(new URL(page.url()).pathname, `${route.path} advanced before the screenshot`).toBe(
        route.path,
      )
    }

    // Wait for real content (fonts + auth gate resolve first), or bail early on an error.
    await expect
      .poll(
        async () => {
          if (errors.length) return 'error'
          const text = (await page.locator('#root').innerText()).trim()
          return text ? 'content' : 'blank'
        },
        { message: `${route.path} rendered blank`, timeout: 15_000 },
      )
      .not.toBe('blank')
    expect(errors, `errors on ${route.path}`).toEqual([])

    await expect(page.getByText(/unmatched route|this screen doesn't exist/i)).toHaveCount(0)

    // JS-driven animations (splash fade, Reanimated entering) ignore CSS animation
    // settings, so wait until two consecutive frames are identical.
    let previous = Buffer.alloc(0)
    await expect
      .poll(
        async () => {
          await page.waitForTimeout(250)
          const frame = await page.screenshot({ animations: 'disabled' })
          const stable = frame.equals(previous)
          previous = frame
          return stable
        },
        { message: `${route.path} never stopped animating`, timeout: 10_000 },
      )
      .toBe(true)

    await page.screenshot({
      path: `artifacts/screenshots/${route.name}.png`,
      animations: 'disabled',
    })

    expect(errors, `errors on ${route.path}`).toEqual([])
  })
}

// Spec 08: "Fits on a 667pt-tall screen without overlapping the button." The body
// scrolls, so the button can't be covered; this checks it doesn't need to scroll at all.
test('/onboarding/8 fits a 375×667 screen without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/onboarding/8', { waitUntil: 'networkidle' })
  await page.getByText('Watch each other show up').waitFor()
  const overflow = await page.evaluate(() =>
    [...document.querySelectorAll('div')]
      .filter(
        (d) => ['auto', 'scroll'].includes(getComputedStyle(d).overflowY) && d.clientHeight > 100,
      )
      .map((d) => d.scrollHeight - d.clientHeight),
  )
  expect(overflow.length, 'no scroll container found').toBeGreaterThan(0)
  expect(Math.max(...overflow), 'content overflows by this many px').toBeLessThanOrEqual(0)
})

// Spec 14: a real drag on the pad unlocks "I'm in"; "Clear" locks it again.
test('/onboarding/14 unlocks on a drawn stroke and Clear resets it', async ({ page }) => {
  await page.goto('/onboarding/14', { waitUntil: 'networkidle' })
  const pad = page.getByLabel('Signature pad. Draw your signature with one finger.')
  const button = page.getByRole('button', { name: 'I’m in →' })
  await pad.waitFor()
  await expect(button).toHaveAttribute('aria-disabled', 'true')

  const box = (await pad.boundingBox())!
  await page.mouse.move(box.x + 30, box.y + 80)
  await page.mouse.down()
  await page.mouse.move(box.x + 120, box.y + 40, { steps: 8 })
  await page.mouse.move(box.x + 220, box.y + 110, { steps: 8 })
  await page.mouse.up()
  await expect(button).not.toHaveAttribute('aria-disabled', 'true')

  await page.getByRole('button', { name: 'Clear signature' }).click()
  await expect(button).toHaveAttribute('aria-disabled', 'true')
})

// ---------------------------------------------------------------------------------------------
// Signed-in screens: the guided Today session, the Today hero card and the seeds celebration.
// The export runs against a placeholder Supabase, so the session, REST rows and passage text
// are all faked at the network layer. Nothing here talks to a real backend.
// ---------------------------------------------------------------------------------------------
const SUPABASE = 'http://127.0.0.1:54321'
const USER = '00000000-0000-4000-8000-000000000001'
const PARTNER = '00000000-0000-4000-8000-000000000002'
const CIRCLE = '00000000-0000-4000-8000-0000000000c1'
const CIRCLE_STUDY = '00000000-0000-4000-8000-0000000000c5'
const STUDY = '00000000-0000-4000-8000-0000000000a1'

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
// HS256 header → supabase-js verifies via GET /auth/v1/user (mocked below), not a JWKS.
const exp = Math.floor(Date.now() / 1000) + 3600 * 24
const ACCESS_TOKEN = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER, aud: 'authenticated', role: 'authenticated', exp })}.sig`
const SESSION = {
  access_token: ACCESS_TOKEN,
  refresh_token: 'refresh',
  token_type: 'bearer',
  expires_in: 3600 * 24,
  expires_at: exp,
  user: { id: USER, aud: 'authenticated', role: 'authenticated', email: 'ruth@example.com' },
}

const localIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const STARTED_ON = localIso(new Date(Date.now() - 2 * 86_400_000)) // today is day 3
const TOTAL_DAYS = 7
const DAYS = Array.from({ length: TOTAL_DAYS }, (_, i) => ({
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
const PROFILES = [
  { id: USER, display_name: 'Ruth Miller', avatar_url: null },
  { id: PARTNER, display_name: 'Caleb Stone', avatar_url: null },
]
const CIRCLE_ROW = {
  id: CIRCLE,
  name: 'Sunday Flock',
  invite_code: 'F3A9C1',
  created_by: USER,
  created_at: '2026-01-01T00:00:00Z',
  goal_days_per_week: 5,
  stakes_label: null,
}
const verseText = (n: number) =>
  `Verse ${n}: In the beginning was the Word, and the Word was with God.`

const pageErrors = new WeakMap<Page, string[]>()

/** Fakes the signed-in backend. `done`: I already finished today and so did my partner. */
async function signIn(
  page: Page,
  { done = false, step = 0, noCircle = false }: { done?: boolean; step?: number; noCircle?: boolean } = {},
) {
  const today = DAYS[2]
  let joined = false // flips once the user joins a circle through the fake backend
  const errors: string[] = []
  pageErrors.set(page, errors)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(
    ([session, stepKey, stepValue]) => {
      localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
      localStorage.setItem(stepKey, stepValue)
    },
    [SESSION, `guided:${CIRCLE_STUDY}:${today.day_number}`, String(step)] as const,
  )

  const completion = (user: string) => ({
    user_id: user,
    circle_study_id: CIRCLE_STUDY,
    day_number: today.day_number,
    completed_at: new Date().toISOString(),
  })
  const tables: Record<string, (select: string) => unknown> = {
    circle_members: (select) =>
      noCircle && !joined
        ? []
        : select.startsWith('circle:')
        ? [{ circle: CIRCLE_ROW }]
        : [USER, PARTNER].map((u) => ({
            circle_id: CIRCLE,
            user_id: u,
            role: u === USER ? 'owner' : 'member',
            joined_at: '2026-01-01T00:00:00Z',
          })),
    profiles: () => PROFILES,
    circle_studies: () => [
      {
        id: CIRCLE_STUDY,
        circle_id: CIRCLE,
        study_id: STUDY,
        started_on: STARTED_ON,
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
    seed_ledger: () => [{ amount: 10 }],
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
    if (url.pathname === '/rest/v1/rpc/join_circle') {
      joined = true
      return json(CIRCLE_ROW)
    }
    const table = url.pathname.match(/^\/rest\/v1\/(\w+)/)?.[1]
    if (!table || route.request().method() !== 'GET') return json([])
    const rows = (tables[table]?.(url.searchParams.get('select') ?? '') ?? []) as unknown[]
    // .single() asks for one object; everything else (incl. maybeSingle) takes an array.
    const wantsObject = route.request().headers()['accept']?.includes('vnd.pgrst.object')
    return json(wantsObject ? rows[0] : rows)
  })
  await page.route('https://bible-api.com/**', (route) =>
    route.fulfill({
      json: {
        verses: Array.from({ length: 12 }, (_, i) => ({
          chapter: Number(route.request().url().split('/').pop()),
          verse: i + 1,
          text: verseText(i + 1),
        })),
      },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
}

/** Waits for the page to stop animating, then saves artifacts/screenshots/<name>.png. */
async function shoot(page: Page, name: string, ready: () => Promise<unknown>) {
  await ready()
  let previous = Buffer.alloc(0)
  await expect
    .poll(
      async () => {
        await page.waitForTimeout(250)
        const frame = await page.screenshot({ animations: 'disabled' })
        const stable = frame.equals(previous)
        previous = frame
        return stable
      },
      { message: `${name} never stopped animating`, timeout: 10_000 },
    )
    .toBe(true)
  await page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
  expect(pageErrors.get(page), `page errors on ${name}`).toEqual([])
}

const GUIDED = [
  { name: 'guided-intro', text: /Day 3/ },
  { name: 'guided-read', text: /Verse 1:/ },
  { name: 'guided-reflect', text: /What stands out/ },
  { name: 'guided-together', text: /Caleb/ },
]
GUIDED.forEach(({ name, text }, step) => {
  test(`/guided ${name} renders`, async ({ page }) => {
    await signIn(page, { step })
    await page.goto('/guided', { waitUntil: 'networkidle' })
    await shoot(page, name, () =>
      expect(page.getByRole('button', { name: /Continue|Finish/ }))
        .toBeVisible({ timeout: 15_000 })
        .then(() => expect(page.getByText(text).first()).toBeVisible()),
    )
  })
})

for (const [name, done, label] of [
  ['today-hero-not-started', false, 'Start'],
  ['today-hero-done', true, /waiting on|Whole flock/],
] as const) {
  test(`/today ${name} renders`, async ({ page }) => {
    await signIn(page, { done })
    await page.goto('/today', { waitUntil: 'networkidle' })
    await shoot(page, name, () =>
      expect(page.getByText(label, { exact: typeof label === 'string' }).first()).toBeVisible({ timeout: 15_000 }),
    )
  })
}

test('/celebrate shows the seeds earned after the congrats', async ({ page }) => {
  await signIn(page, { done: true })
  await page.goto('/celebrate?kind=checkin', { waitUntil: 'networkidle' })
  await shoot(page, 'celebrate-congrats', () =>
    expect(page.getByText('Faithful today!')).toBeVisible({ timeout: 15_000 }),
  )
  await page.getByRole('button', { name: 'Continue' }).click()
  await shoot(page, 'celebrate-seeds', () => expect(page.getByText('+10')).toBeVisible())
})

// The remaining signed-in screens: the other two tabs, Scripture chat and the profile.
const SCREENS = [
  { path: '/pasture', name: 'pasture', ready: (p: Page) => p.getByText('Sunday Flock').first() },
  { path: '/study', name: 'study', ready: (p: Page) => p.getByText("Your group's current study") },
  { path: '/chat', name: 'chat', ready: (p: Page) => p.getByPlaceholder('Message') },
  { path: '/profile', name: 'profile', ready: (p: Page) => p.getByText('Notifications', { exact: true }) },
]
for (const { path, name, ready } of SCREENS) {
  test(`${path} ${name} renders`, async ({ page }) => {
    await signIn(page)
    await page.goto(path, { waitUntil: 'networkidle' })
    await shoot(page, name, () => expect(ready(page)).toBeVisible({ timeout: 15_000 }))
  })
}

// Signed in but no circle yet: land on circle-setup (never on Seeds), and reach account settings from there.
test('a signed-in user with no circle lands on circle-setup and can reach the join/create section', async ({ page }) => {
  await signIn(page, { noCircle: true })
  await page.goto('/today', { waitUntil: 'networkidle' })
  await shoot(page, 'circle-setup', () => expect(page.getByText('Grow together,')).toBeVisible({ timeout: 15_000 }))
  await page.getByRole('button', { name: 'Account & settings' }).click()
  await shoot(page, 'profile-no-circle', () =>
    expect(page.getByText('Join or create a circle', { exact: true })).toBeVisible({ timeout: 15_000 }),
  )
  // Joining here must carry you into the app, not leave you on settings with no way back.
  await page.getByRole('button', { name: 'I have an invite code' }).click()
  await page.getByPlaceholder('ABC123').fill('F3A9C1')
  await page.getByRole('button', { name: 'Join circle' }).click()
  await expect(page).toHaveURL(/\/today$/, { timeout: 15_000 })
  await expect(page.getByText('Pasture', { exact: true }).first()).toBeVisible({ timeout: 15_000 }) // the tab bar
})

test('a user with no circle who opens /seeds is sent to circle-setup', async ({ page }) => {
  await signIn(page, { noCircle: true })
  await page.goto('/seeds', { waitUntil: 'networkidle' })
  await expect(page.getByText('Grow together,')).toBeVisible({ timeout: 15_000 })
})
