// Scripture chat asks before anything is sent: the card, the chat after it, an old chat, and Settings, at both phone sizes, at the
// usual text size and at 130%, and with the height a keyboard leaves.
import { expect, test, type Page } from '@playwright/test'
import { pageErrors, signIn, SUPABASE } from './support/signed-in'

/** The web has no text-size setting: every text grown as the phone would do it. */
const grow = (page: Page) =>
  page.evaluate(() => {
    const texts = [...document.querySelectorAll<HTMLElement>('[dir=auto], textarea')].filter(
      (e) => !e.dataset.grown && !e.closest('[inert]'),
    )
    const sizes = texts.map((e) => getComputedStyle(e)).map((c) => [c.fontSize, c.lineHeight])
    texts.forEach((e, i) => {
      e.dataset.grown = '1'
      e.style.fontSize = `${parseFloat(sizes[i][0]) * 1.3}px`
      if (sizes[i][1] !== 'normal') e.style.lineHeight = `${parseFloat(sizes[i][1]) * 1.3}px`
    })
  })
const KEYBOARD = 260
/** EXPO_PUBLIC_SERVER_URL in scripts/screenshots.mjs. */
const CHAT_SERVER = '127.0.0.1:3999'

for (const [width, height] of [
  [375, 667],
  [393, 852],
])
  for (const big of [false, true]) {
    const size = `${width}x${height}${big ? '-130' : ''}`
    test(`the chat asks first, at ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await signIn(page)
      await page.route(`${SUPABASE}/rest/v1/messages*`, (route) =>
        route.fulfill({
          headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
          json: [
            { id: 'm1', role: 'user', content: 'An old question', citations: [], crisis: false },
          ],
        }),
      )
      const asked: string[] = []
      const seen = (url: string) => url.includes(CHAT_SERVER) && asked.push(url)
      page.on('request', (r) => seen(r.url()))
      page.on('websocket', (w) => seen(w.url()))
      const shot = async (name: string) => {
        if (big) await grow(page)
        await page.waitForTimeout(400)
        await page.screenshot({ path: `artifacts/screenshots/chat-${name}-${size}.png` })
      }
      const ok = page.getByRole('button', { name: "OK, let's talk" })
      const input = page.getByPlaceholder('Message')
      const note = page.getByText('Written by AI. Check the verses.')

      await page.goto('/chat', { waitUntil: 'networkidle' })
      await expect(page.getByText('Before you ask')).toBeVisible()
      await page.waitForTimeout(1300) // the splash has faded
      await shot('card')
      await expect(ok).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: 'Not now' })).toBeInViewport({ ratio: 1 })
      await expect(page.getByText(/^Answers here are written by AI/)).toBeInViewport({ ratio: 1 })
      await expect(input).toHaveCount(0)

      await page.goto('/chat?id=conv1', { waitUntil: 'networkidle' })
      await expect(page.getByText('An old question')).toBeVisible()
      await expect(input).toHaveCount(0)
      await page.waitForTimeout(1300)
      await shot('old')
      await page.getByRole('button', { name: 'Before you ask' }).click()
      await ok.click()
      await expect(page.getByText('An old question')).toBeVisible()
      await expect(input).toBeVisible()

      await page.goto('/chat', { waitUntil: 'networkidle' }) // remembered
      await expect(page.getByText('How are you feeling?')).toBeVisible()
      await page.waitForTimeout(1300)
      await shot('allowed')
      await expect(note).toBeInViewport({ ratio: 1 })
      await page.setViewportSize({ width, height: height - KEYBOARD })
      await shot('keyboard')
      await expect(input).toBeInViewport({ ratio: 1 })
      await expect(note).toBeInViewport({ ratio: 1 })
      await page.setViewportSize({ width, height })

      await page.goto('/profile', { waitUntil: 'networkidle' })
      const row = page.getByRole('switch', { name: 'Scripture chat uses AI' })
      await expect(row).toBeChecked()
      await row.scrollIntoViewIfNeeded()
      await page.waitForTimeout(1300)
      await shot('settings')
      await row.click()
      await expect(row).not.toBeChecked()
      await page.goto('/chat', { waitUntil: 'networkidle' })
      await expect(ok).toBeVisible()

      expect(asked, 'nothing was sent').toEqual([])
      await ok.dblclick()
      await expect(input).toBeVisible()
      await page.waitForTimeout(600)
      expect(asked, 'a double tap sends nothing').toEqual([])
      await input.fill('Help me rest')
      await page.getByLabel('Send').click()
      await expect.poll(() => asked.length).toBeGreaterThan(0) // this is what sending looks like
      expect(pageErrors.get(page) ?? []).toEqual([])
    })
  }
