// A scheduled "Meet God" day with every step of 2027, from its card to Done, at a small and a large phone. The steps themselves are
// examples of docs/content.md. Reduced motion is on (playwright.config.ts).
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { classicContent } from '../apps/mobile/jest.content'
import { pageErrors, signIn } from './support/signed-in'
import { dock } from './support/sessions'

const md = readFileSync('docs/content.md', 'utf8')
const STEPS = [...md.matchAll(/```json\n([\s\S]+?)```/g)]
  .map((m) => JSON.parse(m[1]))
  .find((b) => b[0]?.type === 'story')
  .filter((s: { type: string }) => s.type !== 'write') // 8 at most; sessions.spec.ts has that one

const title = (page: Page) => page.getByTestId('step-title')
const say = (page: Page) => page.getByTestId('sheep-say')

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  test(`a lesson of eight steps at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size)
    const shot = async (name: string) => {
      // the button is on the screen whatever the step is, and nothing is wider than the phone
      await expect(dock(page)).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width)
      await page.screenshot({
        path: `artifacts/screenshots/lesson-${name}-${size.width}x${size.height}.png`,
        animations: 'disabled',
      })
    }
    const day = classicContent().daily[0] as object
    const lesson = { quest: 'question', color: '#6C7BD9', bg: '#DDE1F8' }
    await signIn(page, {
      content: {
        daily: [
          {
            ...day,
            kind: 'Meet God',
            scripts: [{ ...lesson, done: ['You sat with Him', 'He was glad.'], steps: STEPS }],
          },
        ],
        weekly: [],
      },
    })
    await page.goto('/quests', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('card-answer-question-kind')).toHaveText('Meet God')
    await expect(page.getByTestId('card-answer-question-bar')).toHaveText('8 steps')
    await page.waitForTimeout(1300) // the splash has faded
    await page.screenshot({
      path: `artifacts/screenshots/lesson-card-${size.width}x${size.height}.png`,
      animations: 'disabled',
    })
    await page.getByTestId('card-answer-question-open').click()

    await expect(title(page)).toHaveText('The night by the sea')
    await shot('story')
    await page.getByTestId('story-page').click()
    await expect(page.getByText(/in the morning there was a road/)).toBeVisible()
    await dock(page).click()

    await expect(page.getByTestId('letter')).toBeVisible()
    await shot('letter')
    await dock(page).click() // Make it mine
    await expect(page.getByTestId('write-0')).toHaveValue('Dear God,\n')
    await page.getByTestId('write-0').fill('Dear God,\nit is me.')
    await shot('letter-mine')
    await dock(page).click()

    await expect(page.getByText(/Be still, and know that I am God/)).toBeVisible()
    await shot('still')
    await dock(page).click()

    await expect(page.getByTestId('find')).toHaveText('Tap the first one.')
    await page.getByTestId('order-1').click()
    await expect(say(page)).toHaveText('Almost. Something else came before that.')
    await shot('order')
    for (const k of [0, 1, 2]) await page.getByTestId(`order-${k}`).click()
    await dock(page).click()

    await page.getByTestId('match-0').click()
    await shot('match')
    for (const k of [1, 2]) await page.getByTestId(`match-${k}`).click()
    await dock(page).click()

    await page.getByRole('radio', { name: 'Not quite' }).click()
    await dock(page).click()
    await expect(say(page)).toHaveText('Yes, it was much quieter.')
    await shot('truth')
    await dock(page).click()

    await page.getByRole('radio', { name: 'Half full' }).click()
    await shot('scale')
    await dock(page).click()

    await expect(page.getByTestId('do-body')).toHaveText('Send a friend one kind sentence.')
    await shot('do')
    await page.getByTestId('later').click() // a browser has no reminders
    await expect(say(page)).toHaveText('I cannot remind you tonight, but it waits for you here.')
    await dock(page).click()
    await expect(page.getByLabel('YOU SAT WITH HIM')).toBeVisible()

    // what was written is in the journal, and nowhere else
    await page.goto('/notes?tab=journal', { waitUntil: 'networkidle' })
    await expect(page.getByText(/it is me\./).first()).toBeVisible()
    await expect(page.getByText('Half full').first()).toBeVisible()
    expect(pageErrors.get(page)).toEqual([])
  })
}
