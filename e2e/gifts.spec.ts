// Rewards as gifts for the pasture, end to end on the web export: every screen that names one at two phone sizes, and a
// chapter's seed from the reader into the bag. Servers without the migration: every other spec. Reduced motion is on.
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
    const backend = await signIn(page, { gifts: true, study: { psalmsDay: 6 } })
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
    await expect(page.getByLabel(/^Crate, 1 (?!mixed).* seed, locked$/)).toBeVisible()
    await shot(page, `gifts-daily-${name}`)
    await page.getByText('Weekly', { exact: true }).click()
    const read = page.getByLabel(/^Read the Word 5 days, 5 of 5, reward 5 .* seeds\. In your bag/)
    await expect(read).toBeVisible()
    await expect(
      page.getByLabel(/^All three, 1 of 3 done, reward 1 .* tree sapling$/),
    ).toBeVisible()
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
    await expect(page.getByText('+1 mixed seed')).toBeVisible()
    await shot(page, `gifts-study-${name}`)

    await page.goto('/seeds', { waitUntil: 'networkidle' })
    await expect(page.getByLabel('Barnaby, for your old seeds, 12 mixed seeds')).toBeVisible({
      timeout: 20_000,
    })
    await shot(page, `gifts-list-${name}`)
    await page.getByRole('button', { name: 'Go to the pasture' }).click()
    await expect(page).toHaveURL(/\/pasture$/)
  })

  test(`a chapter's seed goes from the reader into the bag, once, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const backend = await signIn(page, { gifts: true, study: { psalmsDay: 6 } })
    const db = await fakePasture(page, {
      rev: 1,
      state: grownFarm(NOON),
      now: NOON,
      gifts: backend.gifts,
    })
    await page.goto('/reader?book=JHN&chapter=3', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Done reading' }).dblclick()
    await expect(page.getByTestId('toast')).toContainText(
      '1 mixed seed. In your bag at the pasture',
    )
    await shot(page, `gifts-reader-${name}`)
    await expect.poll(() => backend.gifts!.size).toBe(1)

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

  test(`Lydia sells the streak freeze, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const backend = await signIn(page, { gifts: true })
    const db = await fakePasture(page, {
      rev: 1,
      state: grownFarm(NOON, { place: 'town' }),
      now: NOON,
      gifts: backend.gifts,
      freezes: 1,
    })
    await page.goto('/pasture', { waitUntil: 'networkidle' })
    const market = page.getByRole('button', { name: /Lydia/ })
    await expect(market).toBeAttached({ timeout: 20_000 })
    const middle = async () => {
      const b = (await market.boundingBox())!
      return [b.x + b.width / 2, b.y + b.height * 0.3]
    }
    for (let i = 0; i < 6 && (await middle())[0] < 40; i++) {
      await page.mouse.move(60, 480)
      await page.mouse.down()
      await page.mouse.move(300, 480, { steps: 8 })
      await page.mouse.up()
      await page.waitForTimeout(120)
    }
    const [x, y] = await middle()
    await page.mouse.click(x, y)
    const buy = page.getByRole('button', { name: 'Buy a streak freeze, 150 coins' })
    await buy.scrollIntoViewIfNeeded()
    await page.waitForTimeout(500)
    await shot(page, `gifts-freeze-${name}`)
    await buy.click()
    await expect(page.getByText('You hold 2 of 2', { exact: false })).toBeVisible()
    await expect.poll(() => db).toMatchObject({ freezes: 2, coins: 490, refused: [] })
  })
}

test('a gift lands in a pasture that was open already', async ({ page }) => {
  const backend = await signIn(page, { gifts: true })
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
  const backend = await signIn(page, { gifts: true })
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
