// The shared streak end to end on the web export, at two phone sizes: my first study of the day, everyone in, a repair paid with
// farm coins, and what the others see. The rules are the server's (pgTAP); servers without the migration: every other spec.
// Reduced motion is on; the web draws the pfp as an initial and Woolly as the still art.
import { expect, test, type Page } from '@playwright/test'
import { at, fakePasture, grownFarm } from './support/pasture-backend'
import { pageErrors, signIn, SUPABASE } from './support/signed-in'
import { day, fakeStreak, missedYesterday } from './support/streak-backend'

const NOON = at('2026-12-23T11:00:00Z')
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
const title = (page: Page) => page.getByTestId('moment-title')
const settle = (page: Page) => page.waitForTimeout(1300) // the splash has faded

test.beforeEach(() => test.setTimeout(60_000)) // software-rendered Skia is slow on CI
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

/** Everything of the moment is on the screen, above its buttons. */
async function fits(page: Page, ids: string[]) {
  const last = (await page.getByRole('button').first().boundingBox())!
  for (const id of ids) {
    const box = (await page.getByTestId(id).boundingBox())!
    expect(box.y, id).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height, id).toBeLessThanOrEqual(last.y)
  }
}
async function readOne(page: Page) {
  await page.goto('/study', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('12 day streak')).toBeVisible({ timeout: 20_000 })
  await page.goto('/reader?book=PSA&chapter=117', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('Read today')).toBeVisible({ timeout: 15_000 }) // two verses: a few seconds
  await page.waitForTimeout(4500)
  await expect(page).toHaveURL(/reader/) // never over the reader
  await page.getByRole('button', { name: 'Back' }).click()
}

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const name = `${size.width}x${size.height}`

  test(`my first study: others still to come, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const streak = fakeStreak([true, true, false])
    await signIn(page, { gifts: true, study: { psalmsDay: 6 }, streak })
    await readOne(page)
    await expect(title(page)).toHaveText('You’re in. 3 of 4 so far.', { timeout: 10_000 })
    await expect(page.getByText('Day 13 starts when everyone is in.')).toBeVisible()
    await expect(page.getByLabel('Gideon, not yet')).toBeVisible()
    await fits(page, ['big-number', 'moment-title', 'flames', 'week-row', 'moment-sub'])
    await shot(page, `streak-in-${name}`)
    await page.getByRole('button', { name: 'Continue' }).dblclick()
    await expect(page).toHaveURL(/\/study$/)
    await page.goto('/today', { waitUntil: 'networkidle' }) // a relaunch
    await page.waitForTimeout(2500)
    await expect(page).toHaveURL(/\/today$/)
    expect(streak.seen.first).toBe(day(0))
  })

  test(`the last one in, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    await signIn(page, {
      gifts: true,
      study: { psalmsDay: 6 },
      streak: fakeStreak([true, true, true, true, true]),
    })
    await readOne(page)
    await expect(title(page)).toHaveText('Day 13, together.', { timeout: 10_000 })
    await fits(page, ['big-number', 'moment-title', 'flames', 'week-row'])
    await shot(page, `streak-together-${name}`)
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByLabel('13 day streak')).toBeVisible()
    await page.waitForTimeout(1500)
    await expect(page).toHaveURL(/\/study$/) // no roll-up on top
  })

  test(`a missed day is repaired with farm coins, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const streak = fakeStreak([false, true, false], { ...missedYesterday(), coins: 640 })
    streak.seen = { roll: day(2) }
    const me = await signIn(page, { gifts: true, streak })
    const farm = await fakePasture(page, {
      rev: 1,
      state: grownFarm(NOON),
      now: NOON,
      gifts: me.gifts,
      streak,
    })
    await page.goto('/today', { waitUntil: 'networkidle' })
    await expect(title(page)).toHaveText('Your 12 day streak needs a repair.', { timeout: 20_000 })
    await expect(page.getByText('Someone in your circle missed yesterday.')).toBeVisible()
    await settle(page)
    await fits(page, ['balance', 'moment-title', 'crook'])
    await shot(page, `streak-repair-${name}`)
    await page.getByRole('button', { name: 'Not now' }).click()
    await expect(page).toHaveURL(/\/today$/)
    await page.goto('/today', { waitUntil: 'networkidle' })
    await page.waitForTimeout(2500)
    await expect(page).toHaveURL(/\/today$/) // asked once

    await page.goto('/streak', { waitUntil: 'networkidle' })
    // On the 1st, yesterday is on last month's page.
    if (day(1).slice(0, 7) !== day(0).slice(0, 7))
      await page.getByRole('button', { name: 'Previous month' }).click({ timeout: 20_000 })
    await expect(page.getByLabel(/, missed$/)).toBeVisible({ timeout: 20_000 })
    await settle(page)
    await shot(page, `streak-page-${name}`)
    await page.getByRole('button', { name: 'Repair' }).dblclick()
    await page.route(`${SUPABASE}/rest/v1/rpc/pasture_commit`, (r) =>
      r.abort('internetdisconnected'),
    )
    await page.getByRole('button', { name: 'Repair for 300 coins' }).click()
    await expect(page.getByTestId('repair-error')).toBeVisible()
    await shot(page, `streak-repair-failed-${name}`)
    await page.unroute(`${SUPABASE}/rest/v1/rpc/pasture_commit`)
    await page.getByRole('button', { name: 'Repair for 300 coins' }).dblclick()
    await expect(title(page)).toHaveText('Streak repaired. Still 12 days, together.')
    await expect(
      page.getByText('They are new every morning: great is thy faithfulness.'),
    ).toBeVisible()
    await shot(page, `streak-mended-${name}`)
    expect(farm).toMatchObject({ coins: 340, state: { coins: 340, earned: 300 }, refused: [] })
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page).toHaveURL(/\/streak$/)
    await expect(page.getByLabel(/, missed$/)).toHaveCount(0)
  })

  test(`too few coins, a friend’s repair and a new walk, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const streak = fakeStreak([false], { ...missedYesterday(true), coins: 120 })
    streak.seen = { roll: day(2) }
    await signIn(page, { gifts: true, streak })
    await page.goto('/today', { waitUntil: 'networkidle' })
    await expect(page.getByText('You missed yesterday.')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Anyone in your circle can repair it.')).toBeVisible()
    await settle(page)
    await shot(page, `streak-poor-${name}`)
    await page.getByRole('button', { name: 'Not now' }).click()

    streak.mend('Caleb Stone')
    await page.goto('/today', { waitUntil: 'networkidle' })
    await expect(page.getByText('Caleb repaired it. Thank you, Caleb!')).toBeVisible({
      timeout: 20_000,
    })
    await settle(page)
    await shot(page, `streak-thanks-${name}`)
    await page.getByRole('button', { name: 'Continue' }).click()

    Object.assign(streak.data, { n: 0, fixed: null, last: null, lost: day(0) })
    await page.goto('/today', { waitUntil: 'networkidle' })
    await expect(title(page)).toHaveText('A new walk starts with one step.', { timeout: 20_000 })
    await settle(page)
    await shot(page, `streak-new-walk-${name}`)
  })

  test(`the Circle tab offers the repair, and a tap lights no fire, at ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    const streak = fakeStreak([true, true], { ...missedYesterday(), coins: 640 })
    streak.seen = { roll: day(2), repair: day(1) }
    await signIn(page, { gifts: true, streak, circle: { lit: [1, 2], size: 3 } })
    await page.goto('/circle', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('repair-card')).toBeVisible({ timeout: 20_000 })
    await page
      .getByRole('button', { name: 'You, asleep. Finish one study to light your fire' })
      .click()
    await expect(page.getByTestId('toast')).toHaveText('Finish one study to light your fire')
    await settle(page)
    await shot(page, `streak-circle-${name}`)
    await page.getByRole('button', { name: 'Repair the streak' }).click()
    await expect(title(page)).toHaveText('Your 12 day streak needs a repair.')
    await page.goBack() // Android's back
    await expect(page.getByTestId('repair-card')).toBeVisible()
  })
}

test('an old link with nothing to show leaves for Today', async ({ page }) => {
  await signIn(page, { streak: fakeStreak([true]) })
  await page.goto('/together', { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/today$/, { timeout: 20_000 })
})
