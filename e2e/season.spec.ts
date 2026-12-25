// The global season end to end on the web export: the road at two phone sizes, collecting into the closet and the pasture,
// a lost connection, the old link, and the time between two seasons. Reduced motion is on; the web draws the pfp as an initial.
import { expect, test, type Page } from '@playwright/test'
import { at, fakePasture, grownFarm } from './support/pasture-backend'
import { pageErrors, roadToBethlehem, signIn, SUPABASE } from './support/signed-in'

const NOON = at('2026-12-23T11:00:00Z')
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
const front = (page: Page) => page.locator(':not([inert] *)')
const stop = (page: Page, n: number) => page.getByTestId(`road-stop-${n}`)

test.beforeEach(() => test.setTimeout(60_000)) // software-rendered Skia is slow on CI
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const name = `${size.width}x${size.height}`
  test(`the road, from a tap to the closet and the farm, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const me = await signIn(page, {
      gifts: true,
      clothes: ['wool:cream:first'],
      season: roadToBethlehem({ got: [1, 2] }),
    })
    const db = await fakePasture(page, {
      rev: 1,
      state: grownFarm(NOON),
      now: NOON,
      gifts: me.gifts,
      clothes: me.clothes,
    })
    await page.goto('/quests', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('season-dot')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(1200) // the splash has faded
    await shot(page, `season-dot-${name}`)
    await page.getByTestId('seg-2').click()
    await expect(page.getByText('9d 21h left · stop 7 of 14')).toBeVisible()
    await page.waitForTimeout(400)
    await shot(page, `season-road-${name}`)

    // it opens at the sheep: my stop is wholly between the still part and the tab bar
    const box = async (id: string) => (await page.getByTestId(id).and(front(page)).boundingBox())!
    const view = await box('tab-scroll'),
      mine = await box('season-sheep'),
      still = await box('season-goal')
    expect(mine.y).toBeGreaterThanOrEqual(view.y)
    expect(mine.y + mine.height).toBeLessThanOrEqual(view.y + view.height)
    expect(view.height).toBeGreaterThanOrEqual(149.5)

    await stop(page, 7).dblclick()
    await expect(page.getByText('Evergreen wreath. In your closet')).toBeVisible()
    await shot(page, `season-collected-${name}`)
    await expect(page.getByLabel('Stop 7, Evergreen wreath, collected')).toBeVisible()
    expect(me.clothes!.filter((c) => c.id === 'wreath')).toHaveLength(1)

    for (const n of [3, 4, 5, 6]) {
      await stop(page, n).scrollIntoViewIfNeeded()
      await stop(page, n).click()
      await expect(page.getByLabel(new RegExp(`^Stop ${n}, .*, collected$`))).toBeVisible()
    }
    await expect(page.getByTestId('season-dot')).toHaveCount(0)
    expect(await box('season-goal')).toEqual(still) // only the road moved
    const scroll = page.getByTestId('tab-scroll').and(front(page))
    await scroll.evaluate((el) => void (el.scrollTop = 0))
    await page.waitForTimeout(200)
    await shot(page, `season-top-${name}`)
    await stop(page, 5).scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await shot(page, `season-lantern-${name}`)
    await scroll.evaluate((el) => void (el.scrollTop = el.scrollHeight))
    await expect(page.getByLabel('Stop 14, Bethlehem star band, not reached yet')).toBeVisible()
    await page.waitForTimeout(200)
    await shot(page, `season-end-${name}`)

    await page.goto('/pasture', { waitUntil: 'networkidle' })
    await expect(
      page.getByText(/^From the season’s road: 3 .* seeds, 1 star lantern and 140 coins\.$/),
    ).toBeVisible({
      timeout: 20_000,
    })
    await shot(page, `season-landing-${name}`)
    await expect.poll(() => db.events.length).toBe(4)
    expect(db.refused).toEqual([])
    expect(db.coins).toBe(640 + 140)
    expect(db.state).toMatchObject({ decor: { starlantern: 1 } })

    await page.goto('/sheep-creator', { waitUntil: 'networkidle' })
    await page.getByRole('tab', { name: 'Neck' }).and(front(page)).click()
    await page.getByRole('button', { name: 'Wreath', exact: true }).click()
    await page.waitForTimeout(300)
    await shot(page, `season-closet-${name}`)
  })
}

test('a tap that does not go through says so, and can be repeated', async ({ page }) => {
  const me = await signIn(page, {
    gifts: true,
    season: roadToBethlehem({ days: 2, got: [1], total: 312 }),
  })
  await page.goto('/quests?tab=season', { waitUntil: 'networkidle' })
  await expect(page.getByText('Together: 312 stops. Every goal reached!')).toBeVisible({
    timeout: 20_000,
  })
  await expect(page).toHaveURL(/\/quests$/) // used once
  await page.route(`${SUPABASE}/rest/v1/rpc/season_collect`, (r) => r.abort('internetdisconnected'))
  await stop(page, 2).click()
  await expect(page.getByText('That did not go through. Tap to try again.')).toBeVisible()
  await expect(page.getByLabel('Stop 2, 40 coins, ready to collect')).toBeVisible()
  await page.unroute(`${SUPABASE}/rest/v1/rpc/season_collect`)
  await stop(page, 2).click()
  await expect(page.getByLabel('Stop 2, 40 coins, collected')).toBeVisible()
  expect([...me.gifts!.keys()]).toEqual(['season:road-to-bethlehem-2026:2'])
})

test('the old link opens Season, and between two seasons it is calm', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await signIn(page, { gifts: true, season: { season: null, days: 0, got: [], total: 0 } })
  await page.goto('/season-event', { waitUntil: 'networkidle' })
  await expect(page.getByText('The next season is on its way')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('season-dot')).toHaveCount(0)
  await shot(page, 'season-none-375x667')
})
