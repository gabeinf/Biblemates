// Rewards as gifts for the pasture, end to end on the web export: every screen that names one at two phone sizes, and a
// seed for time in the reader, into the bag. A server without the migration: at the end. Reduced motion is on.
import { expect, test, type Page } from '@playwright/test'
import { at, fakePasture, grownFarm } from './support/pasture-backend'
import { give, pageErrors, signIn } from './support/signed-in'

const NOON = at('2026-12-23T11:00:00Z')
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
const front = (page: Page) => page.locator(':not([inert] *)')

test.beforeEach(() => test.setTimeout(60_000)) // software-rendered Skia is slow on CI
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const name = `${size.width}x${size.height}`
  test(`every reward says what it is, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const backend = await signIn(page, { study: { psalmsDay: 6 } })
    backend.farm = { day: 30, farm_day: Math.floor(Date.now() / 86_400_000), chapter: 3, mixed: 4 }
    backend.weekly = { 'read-word': 5, pray: 1, 'circle-fire': 4 }
    give(backend.gifts!, 'old', 'old-seeds', { mixed: 12 })

    await page.goto('/today', { waitUntil: 'networkidle' })
    await expect(page.getByLabel(/^Pray for a friend.*1 mixed seed, not done$/)).toBeVisible({
      timeout: 20_000,
    })
    await shot(page, `gifts-today-${name}`)

    await page.goto('/quests', { waitUntil: 'networkidle' })
    await expect(page.getByLabel('Read Luke 2, 1 mixed seed, not done')).toBeVisible({
      timeout: 20_000,
    })
    await expect(page.getByLabel(/^Crate \d, 1 mixed seed, locked$/)).toHaveCount(3)
    await shot(page, `gifts-daily-${name}`)
    await page.getByText('Weekly', { exact: true }).click()
    const read = page.getByLabel(
      /^Read the Word 5 days, 5 of 5, reward 1 (?!mixed).* seed\. In your bag/,
    )
    await expect(read).toBeVisible()
    await expect(page.getByLabel('Pray 3 times, 1 of 3, reward 5 mixed seeds')).toBeVisible()
    await expect(page.getByText(/All three/)).toHaveCount(0)
    await page.waitForTimeout(400)
    await shot(page, `gifts-weekly-${name}`)
    // the crop's name stays on its card
    for (const id of ['read-word', 'pray', 'circle-fire']) {
      const card = (await page.getByTestId(`weekly-${id}`).boundingBox())!
      const reward = (await page.getByTestId(`weekly-${id}-reward`).boundingBox())!
      expect(reward.x + reward.width).toBeLessThan(card.x + card.width)
      expect(reward.y).toBeGreaterThan(card.y)
    }

    await page.goto('/study', { waitUntil: 'networkidle' })
    await expect(page.getByLabel('16 mixed seeds in the bag')).toBeVisible({ timeout: 20_000 })
    await shot(page, `gifts-study-${name}`)

    await page.goto('/seeds', { waitUntil: 'networkidle' })
    await expect(page.getByLabel('Barnaby, for your old seeds, 12 mixed seeds')).toBeVisible({
      timeout: 20_000,
    })
    await shot(page, `gifts-list-${name}`)
    await page.getByRole('button', { name: 'Go to the pasture' }).click()
    await expect(page).toHaveURL(/\/pasture$/)
  })

  test(`three minutes in the reader put a seed in the bag, once, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const backend = await signIn(page, { study: { psalmsDay: 6 } })
    const db = await fakePasture(page, {
      rev: 1,
      state: grownFarm(NOON),
      now: NOON,
      gifts: backend.gifts,
    })
    await page.clock.install()
    await page.goto('/reader?book=JHN&chapter=3')
    await expect(page.getByTestId('reader-title')).toHaveText('John 3', { timeout: 20_000 })
    /** A tick at a time, each heard by the server before the next. */
    const readUntil = async (secs: number) => {
      while (backend.study.secs < secs - 5) {
        const before = backend.study.secs
        await page.clock.runFor(30_000)
        await expect.poll(() => backend.study.secs).toBeGreaterThan(before)
      }
    }
    await readUntil(110)
    expect(backend.gifts!.size).toBe(0)
    await page.getByLabel('Next: John 4').click()
    await readUntil(170)
    // a second at a time: he leaves again after five
    const woolly = page.getByText('Here is a gift for reading.')
    await expect
      .poll(() => page.clock.runFor(1000).then(() => woolly.isVisible()), {
        intervals: [50],
        timeout: 30_000,
      })
      .toBe(true)
    await shot(page, `gifts-reader-${name}`)
    await expect.poll(() => backend.gifts!.size).toBe(1)
    await page.clock.runFor(6000)
    await expect(woolly).toBeHidden()

    await page.goto('/pasture', { waitUntil: 'networkidle' })
    await expect(page.getByText('From your reading: 1 mixed seed.')).toBeVisible({
      timeout: 20_000,
    })
    await shot(page, `gifts-landing-${name}`)
    await expect.poll(() => db.events).toEqual([expect.objectContaining({ t: 'gift', c: 0 })])
    expect((db.state as { seeds: object }).seeds).toMatchObject({ mixed: 5 })

    await page.goto('/pasture', { waitUntil: 'networkidle' }) // a relaunch
    await expect(page.getByTestId('pasture-world')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(2500)
    await expect(front(page).getByText(/^From your/)).toHaveCount(0)
    expect(db.events).toHaveLength(1)
    expect(db.refused).toEqual([])
  })
}

test('a gift lands in a pasture that was open already', async ({ page }) => {
  const backend = await signIn(page)
  const db = await fakePasture(page, {
    rev: 1,
    state: grownFarm(NOON),
    now: NOON,
    gifts: backend.gifts,
  })
  await page.goto('/pasture', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('pasture-world')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('tab', { name: 'Today' }).click()
  await expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 })
  give(backend.gifts!, 'goal', 'goal:x:love', { mixed: 1 })
  await page.getByRole('tab', { name: 'Pasture' }).click()
  await expect(page.getByText('From your goals: 1 mixed seed.')).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => db.events).toHaveLength(1)
  expect(db.refused).toEqual([])
})

test('gifts wait for the guided first days, and keep offline', async ({ page }) => {
  const backend = await signIn(page)
  give(backend.gifts!, 'goal', 'goal:x:love', { mixed: 1 })
  const db = await fakePasture(page, {
    rev: 1,
    state: grownFarm(NOON, { g: 98 }),
    now: NOON,
    gifts: backend.gifts,
  })
  await page.goto('/pasture', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('pasture-world')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(2500)
  expect(db.events).toEqual([])
  expect(backend.gifts!.get('goal:x:love')!.claimed_at).toBeNull()

  db.state = grownFarm(NOON)
  db.rev = 2
  await page.goto('/pasture', { waitUntil: 'networkidle' })
  await page.waitForTimeout(100)
  db.offline = true // the seed lands, and its save cannot leave
  await expect(page.getByText('From your goals: 1 mixed seed.')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1500)
  db.offline = false
  await page.goto('/pasture', { waitUntil: 'networkidle' })
  await expect.poll(() => db.events, { timeout: 15_000 }).toHaveLength(1)
  await page.waitForTimeout(1500)
  expect((db.state as { seeds: object }).seeds).toMatchObject({ mixed: 5 })
  expect(db.refused).toEqual([])
})

test('a server without gifts: no number and no packet anywhere, and the page of gifts leads to Today', async ({
  page,
}) => {
  await signIn(page, { gifts: false, study: { psalmsDay: 6 } })
  for (const [path, ready] of [
    ['/today', 'Today’s Path'],
    ['/quests', 'Today’s Harvest'],
    ['/study', 'Your plans'],
  ]) {
    await page.goto(path, { waitUntil: 'networkidle' })
    await expect(front(page).getByText(ready)).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('[aria-label*=" seed"]')).toHaveCount(0)
    await expect(page.getByText(/\bseeds?\b/)).toHaveCount(0)
  }
  await page.goto('/seeds', { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/today$/, { timeout: 15_000 })
})
