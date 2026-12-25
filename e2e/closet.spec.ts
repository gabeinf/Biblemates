// The closet end to end on the web export: Today's button, the wardrobe at home, and the closet by itself when there is no
// going into the house. Reduced motion is on (playwright.config.ts).
import { expect, test, type Page } from '@playwright/test'
import { at, fakePasture, grownFarm } from './support/pasture-backend'
import { pageErrors, signIn } from './support/signed-in'

const NOON = at('2026-12-23T11:00:00Z')
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
/** Screens stay mounted (inert) behind the one in front. */
const front = (page: Page) => page.locator(':not([inert] *)')
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).and(front(page))
const save = (page: Page) => button(page, 'Save')
const room = (page: Page) => page.getByRole('heading', { name: 'YOUR HOME' })
const wear = async (page: Page, tab: string, name: string) => {
  await page.getByRole('tab', { name: tab, exact: true }).click()
  await button(page, name).click()
}
const savedHat = (page: Page) =>
  page.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('sheep-look:v1') ?? '{}') as { look?: { hat: string } }).look
        ?.hat,
  )
const today = async (page: Page) => {
  await page.goto('/today', { waitUntil: 'networkidle' })
  await expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 20_000 })
}

test.beforeEach(() => test.setTimeout(60_000)) // software-rendered Skia is slow on CI
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const name = `${size.width}x${size.height}`
  test(`from Today into the closet at home and back, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    await signIn(page)
    await fakePasture(page, { rev: 1, state: grownFarm(NOON), now: NOON })
    await today(page)
    const hanger = (await button(page, 'Closet').boundingBox())!
    const menu = (await button(page, 'Menu').boundingBox())!
    expect(hanger).toMatchObject({ width: 40, height: 40 })
    expect(hanger.x + hanger.width).toBeLessThanOrEqual(size.width - 10)
    // on the short phone the clock's edge holds it 2 lower
    expect(
      Math.abs(hanger.y + 20 - (menu.y + menu.height / 2)),
      'level with the menu',
    ).toBeLessThan(2)
    await shot(page, `closet-button-${name}`)

    await button(page, 'Closet').dblclick()
    await expect(save(page)).toBeVisible({ timeout: 20_000 })
    await expect(page).toHaveURL(/\/pasture$/) // the request is used up
    await page.waitForTimeout(500)
    await shot(page, `closet-home-${name}`)

    // the tiles are under the tabs, two rows show, and the last one clears the button
    const tabs = (await page.getByRole('tab', { name: 'Wool' }).boundingBox())!
    const first = (await button(page, 'Cream').boundingBox())!
    const foot = (await save(page).boundingBox())!
    expect(first.y).toBeLessThan(tabs.y + tabs.height + 40)
    expect(first.y + first.height * 1.5).toBeLessThan(foot.y)
    await button(page, 'Chocolate').scrollIntoViewIfNeeded()
    const last = (await button(page, 'Chocolate').boundingBox())!
    expect(last.y + last.height).toBeLessThanOrEqual(foot.y)
    // nothing lies under the sheet's own close button
    const x = (await button(page, 'Close').boundingBox())!
    const gender = (await button(page, 'Gender').boundingBox())!
    expect(x.y + x.height).toBeLessThanOrEqual(gender.y)

    await wear(page, 'Hats', 'Crown')
    await shot(page, `closet-hats-${name}`)
    await button(page, 'Close').click()
    await expect(page.getByRole('heading', { name: 'Keep your new look?' })).toBeVisible()
    await page.waitForTimeout(400)
    await shot(page, `closet-ask-${name}`)
    await page.getByRole('link', { name: 'Put it back' }).click()
    await expect(room(page)).toBeVisible()
    await expect(save(page)).toHaveCount(0)
    expect(await savedHat(page)).not.toBe('crown')
    await page.waitForTimeout(400)
    await shot(page, `closet-room-${name}`)

    await button(page, 'Your wardrobe').click()
    await wear(page, 'Hats', 'Crown')
    await save(page).click()
    await expect(save(page)).toHaveCount(0)
    expect(await savedHat(page)).toBe('crown')

    await button(page, 'Outside').click()
    await page.getByRole('tab', { name: 'Today' }).click()
    await expect(page.getByText('Today’s Path')).toBeVisible()
    await page.getByRole('tab', { name: 'Pasture' }).click()
    await page.waitForTimeout(800)
    await expect(save(page)).toHaveCount(0) // not again
    await expect(room(page)).toHaveCount(0)
  })
}

for (const [name, state, waits] of [
  ['a new player', null, 'GENESIS 8:22'],
  ['a ruin', grownFarm(NOON, { barn: 0, g: 2 }), null],
  ['the town', grownFarm(NOON, { place: 'town', cam: 0 }), null],
] as const) {
  test(`by itself, over Today, for ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await signIn(page)
    const db = await fakePasture(page, { rev: state ? 1 : 0, state, now: NOON })
    await today(page)
    await button(page, 'Closet').dblclick()
    await expect(save(page)).toBeVisible({ timeout: 20_000 })
    await expect(page).toHaveURL(/\/sheep-creator$/)
    if (!state) await shot(page, 'closet-alone-375x667')
    await wear(page, 'Hats', 'Crown')
    await save(page).click()
    await expect(page).toHaveURL(/\/today$/)
    await expect(button(page, 'Closet')).toBeVisible()
    await expect(page.getByTestId('tab-bar').and(front(page))).toBeVisible()
    expect(db.events).toEqual([])
    if (!waits) return // drawing the whole farm again is slow, and pasture.test.tsx looks at it
    await page.getByRole('tab', { name: 'Pasture' }).click()
    await expect(page.getByText(waits)).toBeVisible({ timeout: 20_000 }) // the story, from its first card
    await expect(save(page)).toHaveCount(0)
  })
}

test('by itself when the farm cannot load, and from Profile', async ({ page }) => {
  await signIn(page)
  await fakePasture(page, { offline: true })
  await today(page)
  await button(page, 'Closet').click()
  await expect(page).toHaveURL(/\/sheep-creator$/, { timeout: 20_000 })
  await button(page, 'Close').click()
  await expect(page).toHaveURL(/\/today$/)
  await button(page, 'Menu').click()
  await button(page, 'Customize your sheep').dblclick()
  await expect(save(page)).toBeVisible()
  await button(page, 'Close').click()
  await expect(page).toHaveURL(/\/profile$/) // one screen, whatever was tapped
})
