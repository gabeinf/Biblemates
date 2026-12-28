// What the project owner plans in Supabase (docs/content.md), besides the quests: the next season is announced and has a look of its
// own, and the server's reading plans are the list, also when there are more than the sheet can show. At a small and a large phone.
import { expect, test, type Page } from '@playwright/test'
import { pageErrors, roadToBethlehem, signIn } from './support/signed-in'

const DAY = 86_400_000
const shot = (page: Page, name: string) => {
  const { width, height } = page.viewportSize()!
  return page.screenshot({
    path: `artifacts/screenshots/planned-${name}-${width}x${height}.png`,
    animations: 'disabled',
  })
}
const front = (page: Page) => page.locator(':not([inert] *)')
const NEW = {
  ...roadToBethlehem().season!,
  id: 'new-beginnings-2027',
  title: 'New Beginnings',
  look: 'meadow',
  rewards: roadToBethlehem().season!.rewards.map((r, i) =>
    i === 4 ? { lamp: 1 } : i === 6 ? { wear: 'neck:scarf' } : i === 9 ? { birdbath: 1 } : r,
  ),
}
const plan = (id: string, title: string, icon: string, chapters: number) => ({
  id,
  title,
  icon,
  minutes: 4,
  blurb: 'Eighty characters are the most that can be said about a plan, and that fits here',
  days: Array.from({ length: chapters }, (_, i) => ({
    day_number: i + 1,
    book_id: 'MRK',
    chapter: i + 1,
    verse_start: null,
    verse_end: null,
  })),
})
const PLANS = [
  plan('mark-16', 'WISDOM FOR MY FAMILY', 'heart', 16),
  ...['spark', 'book', 'pray', 'heart', 'spark', 'book'].map((icon, i) =>
    plan(`more-${i}`, `Another plan ${i + 1}`, icon, i + 1),
  ),
]

test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const at = `${size.width}x${size.height}`

  test(`the next season is announced below the road at ${at}`, async ({ page }) => {
    await page.setViewportSize(size)
    const left = 2.9 * DAY
    const next = {
      ...NEW,
      starts: new Date(Date.now() + left).toISOString(),
      ends: new Date(Date.now() + left + 28 * DAY).toISOString(),
    }
    await signIn(page, { season: roadToBethlehem({ next }, left) })
    await page.goto('/quests?tab=season', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('season-road')).toBeVisible({ timeout: 20_000 })
    const note = page.getByText(/^New Beginnings starts in [23] days$/)
    await note.scrollIntoViewIfNeeded()
    await expect(note).toBeInViewport()
    await page.waitForTimeout(1300) // the splash has faded
    await shot(page, 'season-next')
  })

  test(`another season looks like itself, and nothing says Bethlehem, at ${at}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await signIn(page, { season: roadToBethlehem({ season: NEW, days: 6, got: [1, 2, 3, 4] }) })
    await page.goto('/quests?tab=season', { waitUntil: 'networkidle' })
    await expect(page.getByText('New Beginnings')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(1300)
    await expect(page.getByTestId('panel').and(front(page))).toHaveCSS('background-color', 'rgb(47, 107, 79)')
    await shot(page, 'season-meadow')
  })

  test(`more plans than the sheet can show can all be reached at ${at}`, async ({ page }) => {
    await page.setViewportSize(size)
    await signIn(page, { plans: PLANS })
    await page.goto('/study', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('continue-card')).toContainText('WISDOM FOR MY FAMILY', {
      timeout: 20_000,
    })
    await page.waitForTimeout(1300)
    await shot(page, 'study')
    await page.getByRole('button', { name: 'Browse all plans' }).click()
    await expect(page.getByTestId('browse-mark-16')).toBeInViewport()
    await expect(page.getByText('Psalms in 30 days')).toHaveCount(0)
    await page.waitForTimeout(400)
    await shot(page, 'browse')
    const last = page.getByTestId('browse-more-5')
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport({ ratio: 1 })
    await page.getByTestId('browse-mark-16').scrollIntoViewIfNeeded()
    await page.getByTestId('browse-mark-16').click({ position: { x: 90, y: 20 } })
    const title = page.getByRole('heading', { name: 'WISDOM FOR MY FAMILY' }).and(front(page))
    await expect(title).toBeVisible()
    await page.waitForTimeout(400)
    const box = (await title.boundingBox())!
    expect(box.x, 'the longest title fits').toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(size.width)
    const words = (await page.getByText(/^Eighty characters/).boundingBox())!
    const card = (await page.getByTestId('today-card').boundingBox())!
    expect(words.y + words.height, 'the longest blurb ends above the card').toBeLessThan(card.y)
    await shot(page, 'plan')
  })
}
