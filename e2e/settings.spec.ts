// Settings, from the menu on the Circle tab: every size of circle, as its owner and as a member, one of them removed on another phone,
// the circle closed, and the two things a player is told once. (Questions before a change are native alerts, which the web does not
// have: circle-settings.test.tsx answers them.)
import { expect, test, type Page } from '@playwright/test'
import { crowd } from './support/circle-backend'
import { ownedCircle, pageErrors, signIn } from './support/signed-in'
import { streakOf } from './support/streak-backend'

test.beforeEach(() => test.setTimeout(60_000))
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))
const front = (page: Page) => page.locator(':not([inert] *)')
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).and(front(page))
const shot = (page: Page, name: string) =>
  page.screenshot({
    path: `artifacts/screenshots/settings-${name}.png`,
    animations: 'disabled',
  })
const members = (page: Page) => page.getByTestId('settings-member')

/** The tab comes to the front again, long enough after the last answers that they are asked for anew. */
const lookAgain = (page: Page) =>
  page.evaluate(() => {
    const now = Date.now
    Date.now = () => now() + 60_000
    for (const v of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
      document.dispatchEvent(new Event('visibilitychange'))
    }
  })

async function open(page: Page, owned: ReturnType<typeof ownedCircle>) {
  await signIn(page, {
    gifts: true,
    streak: streakOf(owned.people),
    circle: { people: owned.people },
    owned,
  })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1300) // the splash has faded
  await button(page, 'Menu').click()
  await expect(page).toHaveURL(/\/profile$/)
}

/** Nothing sticks out at the side, and whatever can be pressed is a finger tall, its slop included. */
async function fits(page: Page) {
  const { width } = page.viewportSize()!
  const all = await page
    .locator('[role=button], [role=radio], [role=link], [data-testid=settings-member]')
    .and(front(page))
    .evaluateAll((els) =>
      els.map((e) => {
        const b = e.getBoundingClientRect()
        return { x: b.x, r: b.right, h: b.height, words: e.scrollWidth - e.clientWidth }
      }),
    )
  expect(all.length).toBeGreaterThan(8)
  for (const b of all) {
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.r).toBeLessThanOrEqual(width)
    expect(b.words).toBeLessThanOrEqual(1)
    expect(b.h).toBeGreaterThanOrEqual(28)
  }
}

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const at = `${size.width}x${size.height}`
  for (const n of [1, 2, 3, 4, 5, 6])
    test(`the owner of a circle of ${n}, and then one less, at ${at}`, async ({ page }) => {
      await page.setViewportSize(size)
      const owned = ownedCircle(crowd('i'.repeat(n)))
      await open(page, owned)
      await expect(members(page)).toHaveCount(n)
      await expect(page.getByTestId('head-count')).toHaveText(`${n} of 6`)
      await expect(button(page, /^Remove /)).toHaveCount(n - 1)
      await expect(button(page, 'Invite someone')).toHaveCount(n < 6 ? 1 : 0)
      await fits(page)
      await shot(page, `owner-${n}-${at}`)
      if (n === 1) return
      if (n === 4) {
        await page.setViewportSize({ width: size.width, height: 2000 }) // the whole page at once
        await fits(page)
        await shot(page, `whole-${size.width}`)
        await page.setViewportSize(size)
      }
      owned.people = owned.people.slice(0, -1)
      owned.row.invite_code = 'C0DE000009'
      await lookAgain(page)
      await expect(members(page)).toHaveCount(n - 1)
      await expect(button(page, 'Copy code C0DE000009')).toBeVisible()
    })
}

test('the owner closes the circle and renames it; the Circle tab stops inviting', async ({
  page,
}) => {
  await open(page, ownedCircle(crowd('i')))
  await page.getByLabel('Let new people join').click()
  await expect(page.getByText('This circle is not taking new people right now.')).toBeVisible()
  await expect(button(page, 'Invite someone')).toHaveCount(0)
  await button(page, 'Rename').click()
  await page.getByLabel('Name of the circle').fill('The Early Flock')
  await shot(page, 'rename')
  await button(page, 'Save').click()
  await expect(page.getByTestId('name-sheet')).toHaveCount(0)
  await expect(page.getByText('The Early Flock')).toBeVisible()
  await page.goBack()
  await page.getByTestId('invite').and(front(page)).click()
  await expect(page.getByTestId('toast')).toHaveText(
    'This circle is not taking new people right now.',
  )
})

test('a member has none of the owner’s controls', async ({ page }) => {
  const people = crowd('iio')
  await open(page, ownedCircle(people, { owner: people[1].id }))
  await expect(members(page)).toHaveCount(3)
  await expect(page.getByText('For the owner')).toHaveCount(0)
  await expect(button(page, /^Remove /)).toHaveCount(0)
  await expect(button(page, 'Leave circle')).toBeVisible()
  for (const id of ['Sign out', 'Delete account']) await expect(button(page, id)).toHaveCount(1)
})

test('removed: told on the next opening, once, with the ways on', async ({ page }) => {
  const owned = ownedCircle(crowd('iio'), { gone: true, news: 'removed' })
  await signIn(page, { owned, circle: { people: owned.people } })
  await page.goto('/today', { waitUntil: 'networkidle' })
  await expect(page.getByText('You are no longer in this circle.')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1300)
  await shot(page, 'removed')
  await button(page, 'Join another').click()
  await expect(page).toHaveURL(/\/circle$/)
  await expect(page.getByPlaceholder('ABC123')).toBeVisible()
  await expect(page.getByTestId('news-sheet')).toHaveCount(0)
  await button(page, 'Back').click()
  await expect(button(page, 'Start a new circle')).toBeVisible()
  await button(page, 'Menu').click()
  await expect(page).toHaveURL(/\/profile$/)
  await page.goto('/today', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('news-sheet')).toHaveCount(0)
})

test('the new owner is told once', async ({ page }) => {
  const owned = ownedCircle(crowd('iio'), { news: 'owner' })
  await signIn(page, { owned, streak: streakOf(owned.people), circle: { people: owned.people } })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByText('You now look after the circle.')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1300)
  await shot(page, 'new-owner')
  await page.getByTestId('news-sheet').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByTestId('news-sheet')).toHaveCount(0)
  expect(owned.news).toBeNull()
})
