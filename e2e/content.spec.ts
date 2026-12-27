// The quests of the day and the week: what is published, the evergreen sets, the Circle quest that comes and goes, and the week
// for a player without a circle. At a small and a large phone.
import { expect, test, type Page } from '@playwright/test'
import { classicContent } from '../apps/mobile/jest.content'
import { dayKey, weekKey } from '../apps/mobile/src/lib/quests'
import { pageErrors, signIn } from './support/signed-in'

const REQUEST = 'An exam on Friday, and a long week of work before it is over'
const SIZES = [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]
const shot = (page: Page, name: string) => {
  const { width, height } = page.viewportSize()!
  return page.screenshot({
    path: `artifacts/screenshots/content-${name}-${width}x${height}.png`,
    animations: 'disabled',
  })
}
const open = async (page: Page) => {
  await page.goto('/quests', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('card-read-luke-2')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1300) // the splash has faded
}

for (const size of SIZES) {
  const at = `${size.width}x${size.height}`

  test(`the Circle quest is there while Caleb asks, and leaves quietly at ${at}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    const backend = await signIn(page, { request: REQUEST })
    await open(page)
    await expect(page.getByTestId('card-circle-title')).toHaveText('Pray for Caleb')
    await expect(page.getByTestId('card-circle-subtitle')).toHaveText(REQUEST)
    const line = (await page.getByTestId('card-circle-subtitle').boundingBox())!
    const button = (await page.getByTestId('card-circle-button').boundingBox())!
    expect(line.x + line.width, 'a long request ends before the button').toBeLessThanOrEqual(
      button.x,
    )
    await page.getByTestId('card-circle').scrollIntoViewIfNeeded()
    await shot(page, 'circle-quest')

    // the session prays for him
    await page.getByTestId('card-circle-open').click()
    await expect(page.getByTestId('step-sub')).toHaveText('For Caleb.')
    await page.getByTestId('close').click()

    backend.request = null // answered; the tab looks again when it opens
    await page.getByRole('tab', { name: 'Today' }).click()
    await page.getByRole('tab', { name: /^Quests/ }).click()
    await expect(page.getByTestId('card-circle')).toHaveCount(0, { timeout: 15_000 })
    await expect(page.getByText('An exam')).toHaveCount(0)
    await shot(page, 'no-circle-quest')
    expect(pageErrors.get(page)).toEqual([])
  })

  test(`published titles, passage, session and goals at ${at}`, async ({ page }) => {
    await page.setViewportSize(size)
    const day = classicContent().daily[0] as { quests: { kind: string; title: string }[] }
    await signIn(page, {
      content: {
        daily: [
          {
            day: dayKey(new Date()),
            quests: day.quests.map((q) =>
              q.kind === 'read' ? { ...q, title: 'Read Psalm 121' } : q,
            ),
            passage: 'PSA.121',
            scripts: null,
            goals: {
              pray: { title: 'Pray for the people next door', tag: 'Midday · before lunch' },
              love: { title: 'Write to someone you miss very much!', tag: 'Evening · ten minutes' },
            },
          },
        ],
        weekly: [
          {
            week: weekKey(new Date()),
            quests: [
              { kind: 'question', target: 3, title: 'Answer three questions' },
              { kind: 'verse', target: 2, title: 'Learn two verses' },
              { kind: 'circle-fire', target: 4, title: 'Four nights at the fire' },
            ],
          },
        ],
      },
    })
    await open(page)
    await expect(page.getByTestId('card-read-luke-2-title')).toHaveText('Read Psalm 121')
    await expect(page.getByTestId('chip-note')).toHaveText('New quests tomorrow')
    const [chip, note, title] = await Promise.all(
      ['chip', 'chip-note', 'title'].map((id) => page.getByTestId(id).boundingBox()),
    )
    expect(note!.y, 'the note is under the time left').toBeGreaterThanOrEqual(
      chip!.y + chip!.height,
    )
    expect(title!.y + title!.height, 'and over the title').toBeGreaterThan(note!.y + note!.height)
    await shot(page, 'published-day')
    await page.getByRole('tab', { name: 'Weekly' }).click()
    await expect(page.getByTestId('weekly-circle-fire-title')).toHaveText('Four nights at the fire')
    await shot(page, 'published-week')
    await page.getByRole('tab', { name: 'Daily' }).click()
    await page.getByTestId('card-read-luke-2-open').click()
    await expect(page.getByText('PSALM 121:1-4')).toBeVisible()
    await page.getByTestId('close').click()
    await page.getByRole('tab', { name: 'Today' }).click()
    await expect(page.getByText('Pray for the people next door')).toBeVisible()
    await expect(page.getByText('Write to someone you miss very much!')).toBeVisible()
    for (const goal of ['pray', 'love']) {
      const words = page.getByTestId(`goal-${goal}`).getByText(/^(Pray for|Write to)/)
      const cut = await words.evaluate(
        (e) => e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth,
      )
      expect(cut, `the title of ${goal} is all there`).toBe(false)
    }
    await shot(page, 'published-goals')
    expect(pageErrors.get(page)).toEqual([])
  })

  test(`nothing scheduled and no circle: evergreen quests, and no fire at ${at}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await signIn(page, { content: { daily: [], weekly: [] }, noCircle: true })
    await open(page)
    await expect(page.locator('[data-testid^="card-"][data-testid$="-title"]')).toHaveCount(4)
    await expect(page.getByTestId('card-circle')).toHaveCount(0)
    await shot(page, 'evergreen-day')
    await page.getByRole('tab', { name: 'Weekly' }).click()
    await expect(page.locator('[data-testid^="weekly-"][data-testid$="-title"]')).toHaveCount(3)
    await expect(page.getByTestId('weekly-circle-fire')).toHaveCount(0)
    await shot(page, 'evergreen-week-solo')
    expect(pageErrors.get(page)).toEqual([])
  })

  test(`a server without the tables: evergreen days, and the week it can pay for at ${at}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await signIn(page, { content: null })
    await open(page)
    await expect(page.locator('[data-testid^="card-"][data-testid$="-title"]')).toHaveCount(4)
    await page.getByRole('tab', { name: 'Weekly' }).click()
    await expect(page.getByText('Light the Circle fire 5 nights')).toBeVisible()
    await expect(page.getByText('Pray 3 times')).toBeVisible()
    expect(pageErrors.get(page)).toEqual([])
  })
}
