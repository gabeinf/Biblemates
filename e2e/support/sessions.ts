import { expect, type Page } from '@playwright/test'

/** The dock button of a session (the big green one under the card). */
export const dock = (page: Page) => page.getByTestId('dock')

const has = async (page: Page, id: string) => (await page.getByTestId(id).count()) > 0

/** Does whatever the current step needs, then presses the dock button when it is ready. False once the Done screen is up. */
async function playStep(page: Page): Promise<boolean> {
  await page.getByTestId('step-title').or(page.getByTestId('done-headline')).first().waitFor() // the step is on screen
  if (await has(page, 'done-headline')) return false
  // Reduced motion (the Playwright default) has no ring: the circle itself is one tap. Otherwise "Tap instead" is the way.
  if (await has(page, 'tap-instead')) await page.getByTestId('tap-instead').click()
  else if (await has(page, 'hold')) await page.getByTestId('hold').click()
  else if (await has(page, 'chip-0'))
    for (const k of [0, 1, 2]) await page.getByTestId(`chip-${k}`).click()
  else if (await has(page, 'write-0')) await page.getByTestId('write-0').fill('Rain on the roof.')
  else if (await has(page, 'word-shepherd'))
    for (const w of ['shepherd', 'shall', 'want']) await page.getByTestId(`word-${w}`).click()
  else if ((await has(page, 'opt-0')) && (await dock(page).isDisabled()))
    // The first tap can land while the screen is still mounting; tap again until the button turns on.
    await expect(async () => {
      if (await dock(page).isDisabled()) await page.getByTestId('opt-0').click()
      await expect(dock(page)).toBeEnabled({ timeout: 800 })
    }).toPass({ timeout: 8000 })
  await expect(dock(page)).toBeEnabled()
  await dock(page).click()
  return true
}

/**
 * Plays the open session to its Done screen with the simplest honest input on every step (first option, three chips, the
 * right words, a line of writing, a tap on the hold circle). `stopAt` leaves the session before finishing that 1-based step instead.
 */
export async function playSession(page: Page, stopAt?: number) {
  for (let guard = 0; guard < 24; guard++) {
    if (stopAt && (await page.getByTestId('step-count').textContent())?.startsWith(`${stopAt} /`))
      return
    if (!(await playStep(page))) return
    await page.waitForTimeout(60)
  }
  throw new Error('the session never reached Done')
}

/** Opens a Today goal, plays its session to Done and goes back to Today. */
export async function finishGoal(page: Page, key: 'read' | 'pray' | 'love') {
  await page.getByTestId(`goal-${key}`).click()
  await expect(page.getByTestId('session-screen')).toBeVisible()
  await playSession(page)
  await page.getByRole('button', { name: 'Back to Today' }).click()
  await expect(page.getByTestId('session-screen')).toHaveCount(0)
  await expect(page.getByTestId('path-card')).toBeVisible()
}
