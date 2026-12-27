// Every painted frame of a cold start on each tab, with a slow server: nothing untrue is ever on screen ("no circle", a 0
// that is not one, "no plan"), nothing goes missing again, and what is there does not move when the data lands.
import { expect, test, type Page } from '@playwright/test'
import { fakePasture, at, grownFarm } from './support/pasture-backend'
import { pageErrors, signIn, SUPABASE, USER } from './support/signed-in'

const PHONES = [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]
/** Longer than the splash waits, so the blank places are seen too. */
const SLOW_MS = 2800

/** What must never be read on a tab, and the parts that stay where they are once drawn. `whole`: the data has landed. */
const TABS = {
  today: {
    never: [/1 goals? left/, /2 goals left/, /Something went wrong/],
    still: ['tab-header', 'panel', 'sheep-main', 'path-card', 'heart-strip', 'goals-header'],
    whole: 'goal-read',
  },
  quests: {
    never: [/Something went wrong/],
    still: ['tab-header', 'panel', 'sheep-main', 'seg', 'hero', 'card-read-luke-2'],
    whole: 'card-practice-gratitude',
  },
  circle: {
    never: [/Walk with a circle/, /Day 1 together/, /Day\s*together/, /0 of 0/, /isn’t loading/],
    still: ['tab-header', 'panel', 'title-text'],
    whole: 'fire-card',
  },
  study: {
    never: [/START A PLAN/, /Something went wrong/],
    still: [
      'tab-header',
      'panel',
      'sheep-main',
      'seg',
      'open-profile',
      'plans-heading',
      'week-card',
    ],
    whole: 'continue-card',
  },
} as const
type Tab = keyof typeof TABS

type Frame = { text: string; at: Record<string, string>; labels: string[] }
const frames = (page: Page) =>
  page.evaluate(() => (window as unknown as { frames: Frame[] }).frames)

/** Notes down every frame the browser paints: the words, the spoken labels, and where each part is. */
const watch = (page: Page) =>
  page.addInitScript(() => {
    const seen: Frame[] = []
    ;(window as unknown as { frames: Frame[] }).frames = seen
    const note = () => {
      const at: Record<string, string> = {}
      for (const el of document.querySelectorAll<HTMLElement>('[data-testid]')) {
        const r = el.getBoundingClientRect()
        if (r.width) at[el.dataset.testid!] ??= [r.x, r.y, r.width].map(Math.round).join()
      }
      if (at['tab-header'] || at['no-circle'])
        seen.push({
          text: document.body.innerText,
          at,
          labels: [...document.querySelectorAll('[aria-label]')].map((e) =>
            e.getAttribute('aria-label')!,
          ),
        })
      requestAnimationFrame(note)
    }
    requestAnimationFrame(note)
  })

const slow = (page: Page) =>
  page.route(`${SUPABASE}/**`, async (route) => {
    await new Promise((ok) => setTimeout(ok, SLOW_MS))
    await route.fallback()
  })

async function check(page: Page, tab: Tab) {
  const { never, still, whole } = TABS[tab]
  const all = await frames(page)
  expect(all.length).toBeGreaterThan(2)
  for (const bad of [...never, /NaN|undefined/])
    expect(
      all.findIndex((f) => bad.test(f.text)),
      `${tab}: ${bad} was on screen`,
    ).toBe(-1)
  expect(all.findIndex((f) => f.labels.some((l) => /^0 (mixed )?seeds/.test(l)))).toBe(-1)
  // Quests' countdown and the like may change their words; the parts themselves stay.
  for (const id of still) {
    const places = new Set(all.map((f) => f.at[id] ?? 'missing'))
    expect([...places], `${tab}: ${id} stays in place`).toHaveLength(1)
    expect(places.has('missing')).toBe(false)
  }
  const first = all.findIndex((f) => f.at[whole])
  expect(all.slice(first).every((f) => f.at[whole])).toBe(true) // once whole, always whole
  return { first, count: all.length }
}

for (const size of PHONES)
  for (const tab of Object.keys(TABS) as Tab[])
    test(`${tab} at ${size.width}: no untrue frame on a first and a second cold start`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      const backend = await signIn(page, { circle: { lit: [0, 1, 2] }, study: { psalmsDay: 6 } })
      backend.farm = { day: 3, farm_day: 20_000, chapter: 1, mixed: 4 } // so 0 seeds is untrue
      await fakePasture(page)
      await slow(page)
      await watch(page)
      const whole = page.getByTestId(TABS[tab].whole).first()

      // Nothing saved: real header, blank places, then the data.
      await page.goto(`/${tab}`)
      await expect(whole).toBeVisible({ timeout: 20_000 })
      await page.waitForTimeout(SLOW_MS + 700) // the quiet refreshes land too
      await check(page, tab)

      // Saved: whole in the very first frame, before the server has said anything.
      await page.goto(`/${tab}`)
      await expect(whole).toBeVisible({ timeout: 20_000 })
      await page.waitForTimeout(SLOW_MS + 700)
      expect((await check(page, tab)).first).toBe(0)
      expect(pageErrors.get(page) ?? []).toEqual([])
    })

test('going from tab to tab for the first time shows each one whole at once', async ({ page }) => {
  await signIn(page, { circle: { lit: [0, 1, 2] }, study: { psalmsDay: 6 } })
  await fakePasture(page)
  await page.goto('/today', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await slow(page) // from here on the server cannot help
  const bar = page.getByTestId('tab-bar')
  for (const [name, whole] of [
    ['Circle', 'members-row'],
    ['Study', 'continue-card'],
    ['Quests', 'card-practice-gratitude'],
  ]) {
    await bar.getByRole('tab', { name: new RegExp(`^${name}`) }).click()
    await expect(page.getByTestId(whole).first()).toBeVisible({ timeout: 1000 })
  }
  await expect(page.getByTestId('circle-loading')).toHaveCount(0)
})

test('offline with nothing saved says so after the cap, and opens when the connection is back', async ({
  page,
}) => {
  await signIn(page, { circle: {} })
  let offline = true
  await page.route(`${SUPABASE}/**`, (route) =>
    offline ? route.abort('internetdisconnected') : route.fallback(),
  )
  // The phone's own probe tells the app; a browser says it with an event, heard once the app is listening.
  await page.addInitScript(() => {
    const t = setInterval(() => dispatchEvent(new Event('offline')), 100)
    setTimeout(() => clearInterval(t), 4000)
  })
  await page.goto('/today')
  const retry = page.getByRole('button', { name: 'Try again' })
  await expect(retry).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('no-circle')).toHaveCount(0)
  await page.waitForTimeout(3000)
  offline = false
  await retry.click()
  await expect(page.getByTestId('goal-read')).toBeVisible({ timeout: 20_000 })
})

test('offline with a saved copy opens as it was left; signed out, nothing of it is on the device', async ({
  page,
}) => {
  await signIn(page, { circle: { lit: [0, 1, 2] }, study: { psalmsDay: 6 } })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('members-row')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1500)
  await page.route(`${SUPABASE}/**`, (route) => route.abort('internetdisconnected'))
  await page.goto('/circle')
  await expect(page.getByTestId('members-row')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('chip-text')).toHaveText('Day 12 together')
  await page.waitForTimeout(5000) // every retry has failed by now
  await expect(page.getByTestId('members-row')).toBeVisible()
  await expect(page.getByTestId('circle-error')).toHaveCount(0)

  // Someone else's session on the same device sees none of it.
  const saved = () => page.evaluate(() => localStorage.getItem('saved-queries:v1') ?? '')
  expect(await saved()).toContain(USER)
  await page.addInitScript(() => localStorage.removeItem('sb-127-auth-token'))
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Hi, Woolly!' })).toBeVisible({ timeout: 20_000 })
  expect(await saved()).toBe('')
})

test('the pasture of last time is there before the server answers', async ({ page }) => {
  await page.setViewportSize(PHONES[0])
  await signIn(page, { circle: {} })
  const now = at('2026-12-23T11:00:00Z')
  await fakePasture(page, { now, state: grownFarm(now), rev: 2, coins: 640 })
  await page.goto('/pasture')
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 30_000 })
  await page.route(`${SUPABASE}/rest/v1/rpc/pasture_*`, () => undefined) // never answers
  await page.goto('/pasture')
  await expect(page.getByLabel('640 coins')).toBeVisible({ timeout: 30_000 })
})
