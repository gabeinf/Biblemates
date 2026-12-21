// Screenshots every /onboarding/<n> route (found on disk) plus a "/" smoke route.
// Fails if a page throws, logs a console error, hits the not-found screen, or renders blank.
import { expect, test, type Page } from '@playwright/test'
import { readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { pageErrors, signIn } from './support/signed-in'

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

// Steps that move on by themselves after a moment (none: every step waits for a tap).
// The page clock is frozen once they render so the screenshot shows the step itself.
const AUTO_ADVANCE = new Set<string>()
// Long enough for the native-splash overlay to fade out, and shorter than the step's own timer.
const AUTO_ADVANCE_SETTLE_MS = 1000

// Steps whose button arrives on a timer: wait for it, so the screenshot shows the finished screen.
const READY: Record<string, (page: Page) => Promise<unknown>> = {
  '/onboarding/1': (page) =>
    expect(page.getByRole('button', { name: 'Hi, Woolly!' })).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 }),
  '/onboarding/3': (page) =>
    expect(page.getByRole('button', { name: 'I read it' })).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 }),
}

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

    // The sheep's screens loop animations (falling leaves) that never settle; they are checked with reduced motion.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const autoAdvance = AUTO_ADVANCE.has(route.path)
    if (autoAdvance) await page.clock.install()

    await page.goto(route.path, { waitUntil: 'networkidle' })

    if (route.path === '/') {
      // A signed-out visit to "/" starts onboarding with the sheep's peek.
      await expect
        .poll(() => visited, { message: 'the root never opened the peek' })
        .toContain('/onboarding/1')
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

    await READY[route.path]?.(page)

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

// The lesson, signed out: read John 3:16, fill both blanks (a wrong word first), say it back, land on the finish.
test('the first lesson runs from the sneak peek to the +5 seeds, signed out', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/onboarding/2', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Try one with me' }).click()

  const read = page.getByRole('button', { name: 'I read it' })
  await expect(read).not.toHaveAttribute('aria-disabled', 'true', { timeout: 15_000 })
  await read.click()

  await page.getByRole('button', { name: 'feared' }).click() // wrong: nothing fills in
  await expect(page.getByRole('button', { name: 'Next' })).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'loved' }).click()
  await page.getByRole('button', { name: 'believeth' }).click()
  await page.getByRole('button', { name: 'Next' }).click()

  // With reduced motion there is no ring to hold: one tap says it.
  await page.getByRole('button', { name: 'Tap to say it back' }).click()
  await expect(page.getByText('Amen')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'LESSON DONE!' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByLabel('Plus 5 seeds')).toBeVisible()
  await page.getByRole('button', { name: 'Make my sheep' }).click()
  await expect(page.getByText('MAKE YOUR SHEEP').first()).toBeVisible({ timeout: 10_000 })
})

// ---------------------------------------------------------------------------------------------
// Signed-in screens: the guided Today session, the Today hero card and the seeds celebration.
// The export runs against a placeholder Supabase, so the session, REST rows and passage text
// are all faked at the network layer. Nothing here talks to a real backend.
// ---------------------------------------------------------------------------------------------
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

test('/today renders', async ({ page }) => {
  await signIn(page)
  await page.goto('/today', { waitUntil: 'networkidle' })
  await shoot(page, 'today', () => expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 }))
})

test('/celebrate shows the seeds earned after the congrats', async ({ page }) => {
  await signIn(page, { done: true })
  await page.goto('/celebrate?kind=checkin', { waitUntil: 'networkidle' })
  await shoot(page, 'celebrate-congrats', () =>
    expect(page.getByText('Faithful today!')).toBeVisible({ timeout: 15_000 }),
  )
  await page.getByRole('button', { name: 'Continue' }).click()
  await shoot(page, 'celebrate-seeds', () => expect(page.getByText('+10')).toBeVisible())
})

// The remaining signed-in screens: the other tabs, Scripture chat and the profile.
const SCREENS = [
  { path: '/quests', name: 'quests', ready: (p: Page) => p.getByText('Today’s Harvest') },
  { path: '/pasture', name: 'pasture', ready: (p: Page) => p.getByText('Sunday Flock').first() },
  { path: '/study', name: 'study', ready: (p: Page) => p.getByText('Open the Word. Walk a plan.') },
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

// Signed in but no circle yet (a player who signed up alone): Today works, the Circle tab offers a circle, and the
// circle-only screens send them to circle-setup.
test('a player with no circle sees Today, and the Circle tab offers to start or join one', async ({ page }) => {
  await signIn(page, { noCircle: true })
  await page.goto('/today', { waitUntil: 'networkidle' })
  await shoot(page, 'today-solo', () => expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 }))
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await shoot(page, 'circle-none', () => expect(page.getByText('Walk with a circle')).toBeVisible({ timeout: 15_000 }))
})

test('circle-setup lets a signed-in user with no circle reach the join/create section', async ({ page }) => {
  await signIn(page, { noCircle: true })
  await page.goto('/circle-setup', { waitUntil: 'networkidle' })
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
