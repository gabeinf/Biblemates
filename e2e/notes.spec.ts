// Notes and highlights, the "Your study" sheet and the circle's news, on the web export with the fake backend, at both phone
// sizes: note a verse and share it, find it on the notes page, open the plan browser, and read it in the circle.
import { expect, test } from '@playwright/test'
import { pageErrors, signIn } from './support/signed-in'

for (const [width, height] of [
  [375, 667],
  [393, 852],
]) {
  const size = `${width}x${height}`
  test(`Notes: save, share and find a note, then read the circle's news, at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    const backend = await signIn(page, { study: { psalmsDay: 6 }, circle: { lit: [1, 2] } })
    const shot = async (name: string) => {
      await page.waitForTimeout(400)
      await page.screenshot({ path: `artifacts/screenshots/${name}-${size}.png` })
    }

    await page.goto('/reader?book=PSA&chapter=23', { waitUntil: 'networkidle' })
    await page.getByTestId('verse-1').click()
    await page.getByTestId('color-FFE9A8').click()
    await page.getByTestId('verse-note').click()
    await page.getByTestId('note-input').fill('He leads me.')
    await page.getByRole('switch', { name: 'Share with my circle' }).click()
    await shot('notes-share')
    await page.getByTestId('note-save').click()
    await expect.poll(() => [...backend.study.notes]).toHaveLength(1)

    await page.goto('/study', { waitUntil: 'networkidle' })
    await page.getByLabel('Open your study').click()
    await expect(page.getByTestId('profile-sheet')).toBeVisible()
    await shot('notes-your-study')
    await page.getByTestId('profile-plans').click()
    await expect(page.getByTestId('browse-sheet')).toBeVisible()
    await page.getByLabel('Close', { exact: true }).click({ position: { x: 20, y: 20 } })
    await expect(page.getByTestId('browse-sheet')).toBeHidden()
    await page.getByLabel('Open your study').click()
    await page.getByTestId('profile-notes').click()
    await expect(page.getByTestId('kept-PSA:23:1')).toContainText('He leads me.')
    await shot('notes-page')
    await page.getByTestId('kept-1').click()
    await expect(page.getByTestId('kept-PSA:23:1')).toBeVisible()
    await shot('notes-highlights')
    await page.getByRole('button', { name: /^Psalm 23:1\./ }).click()
    await expect(page).toHaveURL(/\/reader\?book=PSA&chapter=23&verse=1/)

    await page.goto('/circle', { waitUntil: 'networkidle' })
    await page.getByTestId('circle-today').scrollIntoViewIfNeeded()
    await expect(page.getByText('You shared a note')).toBeVisible()
    await expect(page.getByTestId('circle-today').getByText('He leads me.')).toBeVisible()
    await shot('notes-circle-today')
    expect(pageErrors.get(page) ?? []).toEqual([])
  })
}
