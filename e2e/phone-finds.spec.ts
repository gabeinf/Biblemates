// Found on the user's phone (#420), on the web export: every session screen fits the phone, lists end softly and run to the
// edge, the seed strip shows the packet in hand, and the bag says what is new until it is opened.
import { expect, test, type Page } from '@playwright/test'
import { SESSION_IDS } from '../apps/mobile/src/lib/session-scripts'
import { at, fakePasture, grownFarm } from './support/pasture-backend'
import { dock, playSession } from './support/sessions'
import { pageErrors, signIn } from './support/signed-in'

const NOON = at('2026-12-23T11:00:00Z')
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/finds-${name}.png`, animations: 'disabled' })
const opacity = (page: Page, box: string, end: 'first' | 'last') =>
  page
    .getByTestId(box)
    .locator('xpath=..')
    .getByTestId(`fade-${end}`)
    .last()
    .evaluate((el) => Number(getComputedStyle(el).opacity))
/** How far a box can be scrolled, in px. */
const spare = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((el) => el.scrollHeight - el.clientHeight)

test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

// The browser has no safe areas: the phones less their status bar and home indicator.
for (const [name, width, height] of [
  ['375x667', 375, 647],
  ['393x852', 393, 759],
  ['440x956', 440, 860],
] as const)
  test(`every step and every done screen fits ${name}`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    await signIn(page)
    const fits = async (what: string) => {
      expect(await spare(page, 'session-body'), what).toBeLessThanOrEqual(0)
      for (const id of ['dock', 'pasture', 'later']) {
        const part = page.getByTestId(id)
        if (!(await part.count())) continue
        const box = (await part.boundingBox())!
        expect(box.y + box.height, `${what} ${id}`).toBeLessThanOrEqual(height)
      }
    }
    for (const id of SESSION_IDS) {
      await page.goto(`/session?id=${id}`, { waitUntil: 'networkidle' })
      await expect(page.getByTestId('session-screen')).toBeVisible({ timeout: 15_000 })
      await page.waitForTimeout(1300) // the splash has faded
      const steps = Number((await page.getByTestId('step-count').textContent())!.split('/')[1])
      for (let step = 1; step <= steps; step++) {
        await playSession(page, step)
        await fits(`${id} step ${step}`)
        expect(await spare(page, 'step-body'), `${id} card ${step}`).toBeLessThanOrEqual(0)
        await shot(page, `${name}-${id}-${step}`)
      }
      await playSession(page)
      await expect(page.getByTestId('done-headline')).toBeVisible()
      await expect(page.getByRole('link', { name: 'Visit the pasture' })).toBeInViewport({
        ratio: 1,
      })
      await fits(`${id} done`)
      const left = (await page.getByTestId('done-left').boundingBox())!
      expect(left.y + left.height).toBeLessThan((await dock(page).boundingBox())!.y)
      await shot(page, `${name}-${id}-done`)
    }
  })

test('the chapters fade where there are more and run down to the edge', async ({ page }) => {
  await signIn(page)
  await page.goto('/study', { waitUntil: 'networkidle' })
  await page
    .getByRole('tab', { name: 'Bible' })
    .or(page.getByText('Bible', { exact: true }))
    .first()
    .click()
  await page.getByText('Genesis', { exact: true }).first().click()
  const sheet = page.getByTestId('chapter-sheet')
  await expect(sheet).toBeVisible()
  await page.waitForTimeout(400)
  const list = page.getByTestId('chapter-list')
  const box = (await list.boundingBox())!
  expect(Math.round(box.y + box.height)).toBe(844)
  expect([
    await opacity(page, 'chapter-list', 'first'),
    await opacity(page, 'chapter-list', 'last'),
  ]).toEqual([0, 1])
  await shot(page, 'chapters-top')
  await list.evaluate((el) => void (el.scrollTop = 200))
  await expect.poll(() => opacity(page, 'chapter-list', 'first')).toBe(1)
  await shot(page, 'chapters-middle')
  await list.evaluate((el) => void (el.scrollTop = el.scrollHeight))
  await expect.poll(() => opacity(page, 'chapter-list', 'last')).toBe(0)
  await expect(page.getByTestId('chapter-50')).toBeInViewport({ ratio: 1 })
  await shot(page, 'chapters-end')
  // the faded end lets a tap through
  const last = (await page.getByTestId('chapter-49').boundingBox())!
  await page.mouse.click(last.x + 10, last.y + last.height / 2)
  await expect(page).toHaveURL(/chapter=49/)
})

test('the bag counts what is new until it is opened, and marks it there', async ({ page }) => {
  test.setTimeout(60_000)
  await signIn(page)
  const seeds = { wheat: 1, carrot: 1, radish: 1, barley: 1, lettuce: 1, flax: 1, mixed: 27 }
  const db = await fakePasture(page, {
    rev: 1,
    state: grownFarm(NOON, { seeds, bag: { wheat: 2 }, news: { 'crop:wheat': 2 }, sel: 'lettuce' }),
    now: NOON,
  })
  await page.goto('/pasture', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('pasture-world')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Open tools, 2 new in the bag' }).click()
  await shot(page, 'bag-number')
  await page.getByRole('button', { name: 'Bag, 2 new' }).click()
  await expect(page.getByRole('button', { name: 'Wheat, 2, new' })).toBeVisible()
  await page.waitForTimeout(600)
  await shot(page, 'bag-new')
  await expect.poll(() => db.state?.news, { timeout: 10_000 }).toEqual({})
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Open tools' }).click()
  await expect(page.getByRole('button', { name: 'Bag', exact: true })).toBeVisible()

  // the packet in hand is far along the strip: it is brought into view, whole
  await page.getByRole('button', { name: 'Seeds', exact: true }).click()
  const strip = (await page.getByTestId('seed-strip').boundingBox())!
  const held = page.getByRole('button', { name: /^Hold Lettuce/ })
  await expect
    .poll(async () => {
      const b = (await held.boundingBox())!
      return b.x >= strip.x && b.x + b.width <= strip.x + strip.width
    })
    .toBe(true)
  await shot(page, 'seed-strip')
  await page
    .getByRole('button', { name: /^Hold Mixed/ })
    .evaluate((el) => (el as HTMLElement).click())
  await expect.poll(() => opacity(page, 'seed-strip', 'first')).toBe(0)
  await shot(page, 'seed-strip-start')
})
