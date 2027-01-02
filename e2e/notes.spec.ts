// The Activity log, the "Your study" sheet and the circle's news, on the web export with the fake backend, at both phone
// sizes: note a verse and share it, find it on the notes page, open the plan browser, and read it in the circle.
import { expect, test } from '@playwright/test'
import { pageErrors, signIn, SUPABASE } from './support/signed-in'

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
    await page.getByTestId('profile-log').click()
    await expect(page.getByTestId('log-Note-PSA:23:1')).toContainText('He leads me.')
    await shot('notes-log')
    await page.getByTestId('kept-tab-notes').click()
    await expect(page.getByTestId('kept-PSA:23:1')).toContainText('He leads me.')
    await shot('notes-page')
    await page.getByTestId('kept-tab-highlights').click()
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

  test(`Journal: write in a session, read it in the Activity log, add an entry, at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    const backend = await signIn(page)
    const shot = async (name: string) => {
      await page.waitForTimeout(400)
      await page.screenshot({ path: `artifacts/screenshots/${name}-${size}.png` })
    }
    await page.goto('/session?id=q3', { waitUntil: 'networkidle' })
    await shot('journal-write')
    await page.getByTestId('starter-0').click()
    await page.getByTestId('write-0').pressSequentially('rain on the roof.')
    await expect(page.getByTestId('dock')).toBeInViewport({ ratio: 1 })
    await page.getByTestId('dock').click()
    await expect(page.getByTestId('step-title')).toHaveText('Thank Him')
    await expect.poll(() => backend.journal.size).toBe(1)

    await page.goto('/notes', { waitUntil: 'networkidle' })
    await expect(page.getByText('I am thankful for rain on the roof.')).toBeVisible()
    await page.getByTestId('kept-tab-journal').click()
    await page.getByRole('button', { name: 'New entry' }).click()
    await page.getByTestId('entry-input').fill('A quiet day.')
    await expect(page.getByTestId('entry-save')).toBeInViewport({ ratio: 1 })
    await shot('journal-entry')
    await page.getByTestId('entry-save').click()
    await expect(page.getByText('A quiet day.')).toBeVisible()
    await expect.poll(() => backend.journal.size).toBe(2)
    await shot('journal-list')
    expect(pageErrors.get(page) ?? []).toEqual([])
  })

  test(`Bookmarks, reflections and the chat are reached from Study, at ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await signIn(page, { noCircle: true })
    const rows = new Set([1])
    await page.route(`${SUPABASE}/rest/v1/bookmarks*`, (route) => {
      const headers = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': '*',
      }
      const method = route.request().method()
      if (method === 'DELETE') rows.clear()
      if (method === 'POST') for (const r of route.request().postDataJSON()) rows.add(r.verse)
      const created_at = '2026-12-01T10:00:00Z'
      return route.fulfill({
        headers,
        json: [...rows].map((verse) => ({ book_id: 'PSA', chapter: 23, verse, created_at })),
      })
    })
    const shot = async (name: string) => {
      await page.waitForTimeout(400)
      await page.screenshot({ path: `artifacts/screenshots/${name}-${size}.png` })
    }
    await page.goto('/study', { waitUntil: 'networkidle' })
    await page.getByLabel('Open your study').click()
    await expect(page.getByTestId('profile-translation')).toBeInViewport({ ratio: 1 })
    await shot('notes-your-study-chat')
    await page.getByTestId('profile-log').click()
    await page.getByTestId('kept-tab-bookmarks').click()
    await expect(page.getByTestId('kept-PSA:23:1')).toBeVisible()
    for (const t of ['all', 'journal', 'notes', 'highlights', 'bookmarks', 'reflections'])
      expect((await page.getByTestId(`kept-tab-${t}`).boundingBox())!.height).toBeLessThan(50)
    await shot('notes-bookmarks')
    await page.getByLabel('Delete Psalm 23:1').click()
    await expect(page.getByTestId('kept-PSA:23:1')).toHaveCount(0)
    await expect.poll(() => rows.size).toBe(0)
    await page.getByLabel('Undo').click()
    await expect.poll(() => [...rows]).toEqual([1])
    await page.getByTestId('kept-tab-reflections').click()
    await expect(page.getByText(/The Word being with God/)).toBeVisible()
    await shot('notes-reflections')

    await page.goto('/reader?book=PSA&chapter=23', { waitUntil: 'networkidle' })
    await page.getByTestId('verse-2').click()
    await shot('reader-bookmark')
    await page.getByTestId('verse-bookmark').click()
    await expect(page.getByTestId('verse-bookmark')).toHaveText('Bookmarked')
    await expect.poll(() => [...rows]).toEqual([1, 2])

    // the chat is the player's own: no circle needed
    await page.goto('/study', { waitUntil: 'networkidle' })
    await page.getByLabel('Open your study').click()
    await page.getByTestId('profile-chat').dblclick()
    await expect(page.getByText('Before you ask')).toBeVisible()
    await page.getByLabel('Chat history').click()
    await expect(page).toHaveURL(/\/chat-history$/)
    await page.goBack()
    await page.goBack()
    await expect(page).toHaveURL(/\/study$/)
    expect(pageErrors.get(page) ?? []).toEqual([])
  })
}
