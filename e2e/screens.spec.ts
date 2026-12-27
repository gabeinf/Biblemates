// Screenshots every /onboarding/<n> route (found on disk) plus a "/" smoke route.
// Fails if a page throws, logs a console error, hits the not-found screen, or renders blank.
import { expect, test, type Page } from '@playwright/test'
import { readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { at, fakePasture, grownFarm } from './support/pasture-backend'
import { give, pageErrors, signIn, SUPABASE } from './support/signed-in'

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

// Steps 1 to 14 are found on disk.
const routes = [{ path: '/', name: 'smoke-root' }, ...onboardingRoutes()]

// Steps that move on by themselves after a moment (none: every step waits for a tap).
// The page clock is frozen once they render so the screenshot shows the step itself.
const AUTO_ADVANCE = new Set<string>()
// Long enough for the native-splash overlay to fade out, and shorter than the step's own timer.
const AUTO_ADVANCE_SETTLE_MS = 1000

// Steps whose button arrives on a timer: wait for it, so the screenshot shows the finished screen.
const READY: Record<string, (page: Page) => Promise<unknown>> = {
  '/onboarding/1': (page) =>
    expect(page.getByRole('button', { name: 'Hi, Woolly!' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
      { timeout: 15_000 },
    ),
  '/onboarding/3': (page) =>
    expect(page.getByRole('button', { name: 'I read it' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
      { timeout: 15_000 },
    ),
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

    // The end of the lesson asks which reward the server gives. Nothing else here may need the network.
    await page.route(`${SUPABASE}/rest/v1/pasture_gifts*`, (r) =>
      r.fulfill({
        json: [],
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      }),
    )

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
test('the first lesson runs from the sneak peek to its end, signed out', async ({ page }) => {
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
  await page.getByRole('button', { name: 'Make my sheep' }).click()
  await expect(page.getByText('MAKE YOUR SHEEP').first()).toBeVisible({ timeout: 10_000 })
})

// The circle steps, signed out: start a circle, name it, skip the contacts, and arrive at the sign-up with the circle on it.
test('the create path runs from the circle fork to the sign-up', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/onboarding/8', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Start a circle' }).click()
  await page.getByLabel('Circle name').fill('The Sunday Crew')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText('Find friends in your contacts')).toBeVisible({ timeout: 10_000 })
  await page.getByRole('link', { name: 'Skip for now' }).click()
  await expect(page.getByText('Save your progress').first()).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('The Sunday Crew').first()).toBeVisible()
  await page.getByRole('button', { name: 'Continue with email' }).click()
  await expect(page.getByLabel('What should your circle call you?')).toBeVisible()
})

// ---------------------------------------------------------------------------------------------
// Layout: every onboarding step fits every phone. The primary button is on screen, with at least 16 pt of air under it
// (the footer's least bottom padding), and nothing is drawn over it. The footer is pinned, so this holds on short screens
// too. A real bottom inset (the home indicator) cannot be simulated in the web build, so max(inset, 16) is checked at
// 34 and 0 in src/__tests__/onboarding-layout.test.tsx.
// ---------------------------------------------------------------------------------------------
const PHONES = [
  { name: 'iPhone SE', width: 375, height: 667 },
  { name: 'iPhone 15', width: 393, height: 852 },
  { name: 'small Android', width: 360, height: 640 },
]
/** The accessible name of each step's primary button. */
const PRIMARY: Record<number, string> = {
  1: 'Hi, Woolly!',
  2: 'Try one with me',
  3: 'I read it',
  4: 'Next',
  5: 'Tap to say it back',
  6: 'Make my sheep',
  7: 'That’s me!',
  8: 'Start a circle',
  9: 'Next',
  10: 'Continue',
  11: 'Join circle',
  12: 'Continue with email',
  13: 'Share invite link',
  14: 'Continue',
}

const inset = 0 // see the note above
for (const phone of PHONES) {
  test(`every onboarding step fits ${phone.name} (${phone.width}x${phone.height})`, async ({
    page,
  }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: phone.width, height: phone.height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const [step, label] of Object.entries(PRIMARY)) {
      await page.goto(`/onboarding/${step}`, { waitUntil: 'networkidle' })
      const button = page.getByRole('button', { name: label, exact: true }).first()
      await expect(button, `step ${step} has its primary button`).toBeVisible({ timeout: 15_000 })
      const where = `step ${step} on ${phone.name}, inset ${inset}`
      // The footer settles a moment after the page loads.
      await expect
        .poll(
          async () => phone.height - (await button.boundingBox().then((b) => b!.y + b!.height)),
          {
            message: `${where}: at least 12 pt (and the inset) under the button`,
            timeout: 5_000,
          },
        )
        .toBeGreaterThanOrEqual(Math.max(inset, 16) - 1)
      const box = (await button.boundingBox())!
      expect(box.y, `${where}: button starts on screen`).toBeGreaterThanOrEqual(0)
      expect(box.x, `${where}: button is not cut off at the side`).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width, `${where}: button is not cut off at the side`).toBeLessThanOrEqual(
        phone.width,
      )

      // Nothing covers the button: its centre hits the button itself, and no other control overlaps it.
      const covered = await button.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        const overlaps = [
          ...document.querySelectorAll('button, [role="button"], input, a, [role="link"]'),
        ]
          .filter((o) => o !== el && !el.contains(o) && !o.contains(el))
          .filter((o) => {
            const b = o.getBoundingClientRect()
            if (!(
              b.width > 0 &&
              b.height > 0 &&
              b.left < r.right &&
              b.right > r.left &&
              b.top < r.bottom - 1 &&
              b.bottom > r.top + 1
            ))
              return false
            // Only what is really drawn there counts: a tile scrolled out of its panel is clipped, not overlapping.
            const x = (Math.max(b.left, r.left) + Math.min(b.right, r.right)) / 2
            const y = (Math.max(b.top, r.top) + Math.min(b.bottom, r.bottom)) / 2
            const hit = document.elementFromPoint(x, y)
            return !!hit && (o === hit || o.contains(hit))
          })
          .map((o) => o.getAttribute('aria-label') ?? o.textContent ?? o.tagName)
        return { onTop: !!top && (el === top || el.contains(top)), overlaps }
      })
      expect(covered.onTop, `${where}: the button is the top element at its centre`).toBe(true)
      expect(covered.overlaps, `${where}: no control overlaps the button`).toEqual([])
    }
  })
}

// The code step with a code from a shared link in it: the circle is looked up (here faked) and shown as a green chip.
test('a shared link’s code is looked up and the found circle is shown', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/rest/v1/rpc/preview_circle', (route) =>
    route.fulfill({ json: [{ name: 'Sunday Crew', members: 3 }] }),
  )
  await page.goto('/onboarding/11?code=f3a9c1', { waitUntil: 'networkidle' })
  await expect(page.getByText('Found: Sunday Crew · 3 sheep')).toBeVisible({ timeout: 15_000 })
  await page.screenshot({
    path: 'artifacts/screenshots/onboarding-11-found.png',
    animations: 'disabled',
  })
  await expect(page.getByRole('button', { name: 'Join circle' })).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
})

// The sheep creator: the tile grid sits right under the tabs and scrolls inside its own panel, clear of the button.
test('the creator’s tiles start under the tabs and the last row clears the button', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/onboarding/7', { waitUntil: 'networkidle' })
  const tabs = (await page.getByRole('tab', { name: 'Wool' }).boundingBox())!
  const first = (await page.getByRole('button', { name: 'Cream', exact: true }).boundingBox())!
  const done = (await page.getByRole('button', { name: 'That’s me!' }).boundingBox())!
  const gender = (await page.getByRole('button', { name: 'Gender' }).boundingBox())!
  expect(
    gender.x + gender.width,
    'the Gender button is not cut off at the right edge',
  ).toBeLessThanOrEqual(375)
  expect(first.y, 'tiles are top-aligned right under the tabs').toBeLessThan(
    tabs.y + tabs.height + 40,
  )
  expect(first.y + first.height, 'the first row is above the button').toBeLessThan(done.y)
  const last = page.getByRole('button', { name: 'Mocha', exact: true })
  await last.scrollIntoViewIfNeeded()
  const lastBox = (await last.boundingBox())!
  expect(
    lastBox.y + lastBox.height,
    'the last row clears the button after scrolling',
  ).toBeLessThanOrEqual(done.y)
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
  { name: 'guided-read', text: /There was a man of the Pharisees/ },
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
  await shoot(page, 'today', () =>
    expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 }),
  )
})

test('/celebrate shows the seeds earned after the congrats', async ({ page }) => {
  const { gifts } = await signIn(page, { done: true })
  give(gifts!, 'goal', 'goal:x:love', { mixed: 1 })
  await page.goto('/celebrate?kind=checkin', { waitUntil: 'networkidle' })
  await shoot(page, 'celebrate-congrats', () =>
    expect(page.getByText('Faithful today!')).toBeVisible({ timeout: 15_000 }),
  )
  await page.getByRole('button', { name: 'Continue' }).click()
  await shoot(page, 'celebrate-seeds', () => expect(page.getByText('+1')).toBeVisible())
})

// The remaining signed-in screens: the other tabs, Scripture chat and the profile.
const SCREENS = [
  { path: '/quests', name: 'quests', ready: (p: Page) => p.getByText('Today’s Harvest') },
  { path: '/study', name: 'study', ready: (p: Page) => p.getByText('Open the Word. Walk a plan.') },
  { path: '/chat', name: 'chat', ready: (p: Page) => p.getByPlaceholder('Message') },
  {
    path: '/profile',
    name: 'profile',
    ready: (p: Page) => p.getByText('Reminders', { exact: true }),
  },
]
for (const { path, name, ready } of SCREENS) {
  test(`${path} ${name} renders`, async ({ page }) => {
    await signIn(page)
    await page.goto(path, { waitUntil: 'networkidle' })
    await shoot(page, name, () => expect(ready(page)).toBeVisible({ timeout: 15_000 }))
  })
}

// The Pasture tab on Skia's web build: the world draws, a finger moves it to both ends, and the bar floats over it.
test('/pasture draws its world, pans between the farm’s ends, and darkens the bar at night', async ({
  page,
}) => {
  // two dozen swipes on software-rendered Skia: 29 s on CI before the animals, against the default 30
  test.setTimeout(60_000)
  const now = at('2026-12-23T23:30:00Z')
  await signIn(page)
  const db = await fakePasture(page, { rev: 1, state: grownFarm(now), now })
  await page.goto('/pasture', { waitUntil: 'networkidle' })
  const world = page.getByTestId('pasture-world')
  await shoot(page, 'pasture', () => expect(world).toBeVisible({ timeout: 20_000 }))
  const bar = page.getByTestId('tab-bar')
  await expect(bar).toHaveCSS('background-color', 'rgba(46, 71, 64, 0.95)')
  await expect(bar).toHaveCSS('position', 'absolute')
  // the world lies under the bar, down to the bottom of the screen
  expect((await world.boundingBox())!.height).toBe(844)

  const clip = { x: 0, y: 300, width: 390, height: 400 }
  const swipe = async (dx: number) => {
    await page.mouse.move(195 - dx / 2, 420)
    await page.mouse.down()
    await page.mouse.move(195 + dx / 2, 420, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(120)
    return page.screenshot({ clip })
  }
  const start = await page.screenshot({ clip })
  const moved = await swipe(300)
  expect(moved.equals(start), 'a swipe moves the view').toBe(false)
  for (let i = 0; i < 9; i++) await swipe(320)
  const west = await swipe(320)
  expect((await swipe(320)).equals(west), 'the view stops at the west end').toBe(true)
  for (let i = 0; i < 9; i++) await swipe(-320)
  const east = await swipe(-320)
  expect((await swipe(-320)).equals(east), 'the view stops at the east end').toBe(true)
  expect(db.refused).toEqual([])
  expect(pageErrors.get(page)).toEqual([])
})

// The four main tabs at a small and a large phone (the web has no safe areas; tab-screens.test.tsx covers the insets):
// the still part never moves and leaves at least 150 pt to scroll, the last item clears the tab bar, and short content
// still fills the screen down to it.
/** Today stays mounted (inert) behind the other tabs, so look only at the tab in front. */
const onScreen = (page: Page, id: string) => page.locator(`[data-testid="${id}"]:not([inert] *)`)
const TABS = [
  {
    path: '/today',
    still: ['sheep-main', 'path-card', 'marker', 'heart-strip', 'goals-header'],
    first: 'goal-read',
    last: 'goal-love',
  },
  {
    path: '/quests',
    still: ['chip', 'title', 'sheep-main', 'sheep-friend', 'seg', 'hero'],
    first: 'card-read-luke-2',
    last: 'card-circle',
  },
  {
    path: '/circle',
    still: [
      'menu',
      'chip',
      'sheep-main',
      'sheep-1',
      'campfire',
      'fire-card',
      'members-row',
      'member-0-name',
    ],
    first: 'wall-prayer',
    last: 'post-req-job',
  },
  {
    path: '/study',
    still: ['chips', 'open-profile', 'sheep-main', 'seg'],
    first: 'continue-card',
    last: 'week-card',
  },
]
for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  for (const { path, still, first, last } of TABS) {
    const name = `tab-${path.slice(1)}-${size.width}x${size.height}`
    test(`${path} keeps its header still and shows its last item at ${size.width}x${size.height}`, async ({
      page,
    }) => {
      await signIn(page, { circle: { lit: [1, 2, 3] }, request: 'An exam on Friday' })
      await page.setViewportSize(size)
      await page.goto(path, { waitUntil: 'networkidle' })
      const box = async (id: string) => (await onScreen(page, id).boundingBox())!
      const stillBoxes = () => Promise.all(['tab-header', 'panel', ...still].map(box))
      const scroll = onScreen(page, 'tab-scroll')
      await shoot(page, `${name}-top`, () =>
        expect(page.getByTestId(first)).toBeVisible({ timeout: 20_000 }),
      )
      const area = await box('tab-scroll')
      expect(area.height, 'room to scroll').toBeGreaterThanOrEqual(149.5)

      const bar = await box('tab-bar')
      const panel = await box('panel')
      expect(panel.y + panel.height, 'the panel reaches the tab bar').toBeCloseTo(bar.y, 0)
      expect(bar.y + bar.height, 'the tab bar ends the screen').toBeCloseTo(size.height, 0)

      const before = await stillBoxes()
      const firstBefore = await box(first)
      await scroll.evaluate((el) => void (el.scrollTop = el.scrollHeight)) // RN Web replaces el.scrollTo
      await shoot(page, `${name}-bottom`, () => expect(page.getByTestId(last)).toBeVisible())
      expect(await stillBoxes(), 'nothing in the still part moved').toEqual(before)
      const scrolled = await scroll.evaluate((el) => el.scrollTop)
      if (size.height === 667)
        expect(scrolled, 'the small phone really scrolled').toBeGreaterThan(0)
      expect((await box(first)).y, 'only the body moved').toBeCloseTo(firstBefore.y - scrolled, 0)

      const end = await box(last)
      expect(end.y, 'the last item is below the still part').toBeGreaterThanOrEqual(area.y)
      expect(end.y + end.height, 'the last item clears the tab bar').toBeLessThanOrEqual(
        bar.y - 23.5,
      )
    })
  }
}

test('each segment and each tab comes back where it was left', async ({ page }) => {
  await signIn(page)
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/study', { waitUntil: 'networkidle' })
  const scroll = onScreen(page, 'tab-scroll')
  const top = () => scroll.evaluate((el) => Math.round(el.scrollTop))
  const scrollTo = async (y: number) => {
    await scroll.evaluate((el, v) => void (el.scrollTop = v), y)
    await page.waitForTimeout(150) // RN Web says where a scroll ended 100 ms after it: no finger is faster
  }
  await page.getByTestId('seg-1').click()
  await page.getByText('Show all 39 books').click()
  await scrollTo(300)
  await expect.poll(top).toBe(300)
  await page.getByTestId('seg-0').click()
  await expect.poll(top).toBe(0)
  await scrollTo(20)
  await page.getByTestId('seg-1').click()
  await expect.poll(top).toBe(300)
  await page.getByRole('tab', { name: 'Today' }).click()
  await expect(onScreen(page, 'path-card')).toBeVisible()
  await page.getByRole('tab', { name: 'Study' }).click()
  await expect.poll(top).toBe(300)
  await page.getByTestId('seg-0').click()
  await expect.poll(top).toBe(20)
})

test('a tab with little in it still fills the screen', async ({ page }) => {
  await signIn(page)
  await page.setViewportSize({ width: 393, height: 852 })
  await page.goto('/quests', { waitUntil: 'networkidle' })
  await page.getByTestId('seg-2').click()
  await shoot(page, 'tab-quests-season-393x852', () =>
    expect(page.getByTestId('season-card')).toBeVisible(),
  )
  const [panel, bar] = [
    (await onScreen(page, 'panel').boundingBox())!,
    (await page.getByTestId('tab-bar').boundingBox())!,
  ]
  expect(panel.y + panel.height).toBeCloseTo(bar.y, 0)
})

// Signed in but no circle yet (a player who signed up alone): Today works, the Circle tab offers a circle, and the
// screens that need a circle (the Bible reader's reflections, prayer) send them to circle-setup.
test('a player with no circle sees Today, and the Circle tab offers to start or join one', async ({
  page,
}) => {
  await signIn(page, { noCircle: true })
  await page.goto('/today', { waitUntil: 'networkidle' })
  await shoot(page, 'today-solo', () =>
    expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 }),
  )
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await shoot(page, 'circle-none', () =>
    expect(page.getByText('Walk with a circle')).toBeVisible({ timeout: 15_000 }),
  )
})

test('circle-setup leads to Settings, and from there to joining with a code', async ({
  page,
}) => {
  await signIn(page, { noCircle: true })
  await page.goto('/circle-setup', { waitUntil: 'networkidle' })
  await shoot(page, 'circle-setup', () =>
    expect(page.getByText('Grow together,')).toBeVisible({ timeout: 15_000 }),
  )
  await page.getByRole('button', { name: 'Account & settings' }).click()
  await shoot(page, 'profile-no-circle', () =>
    expect(page.getByText('Reminders', { exact: true })).toBeVisible({ timeout: 15_000 }),
  )
  // the setup behind it has the same button, inert
  await page
    .getByRole('button', { name: 'I have an invite code' })
    .and(page.locator(':not([inert] *)'))
    .click()
  await expect(page).toHaveURL(/\/circle$/) // the form it asked for is open, once
  await page.getByPlaceholder('ABC123').fill('F3A9C1')
  await page.getByRole('button', { name: 'Join circle' }).click()
  await expect(page.getByPlaceholder('ABC123')).toHaveCount(0, { timeout: 15_000 })
  await expect(page.getByText('Pasture', { exact: true }).first()).toBeVisible({ timeout: 15_000 }) // the tab bar
})
