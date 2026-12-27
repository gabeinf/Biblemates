// The Study tab end to end on the web export with the fake backend: read day 6 of the Psalms plan, highlight a verse, take a
// note, finish, and see the seeds, streak, Continue card, week, Plan detail and Today's goal move; then relaunch. A second
// test finishes a reading offline and checks it is paid exactly once when the server is back. Reduced motion is on
// (playwright.config.ts), so animations are at rest when we read them.
import { expect, test, type Page } from '@playwright/test'
import { pageErrors, signIn, USER } from './support/signed-in'

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
const settle = (page: Page) => page.waitForTimeout(400) // the entrance stagger (reduced motion) and the sheep
const ready = (page: Page) =>
  expect(page.getByText('Open the Word. Walk a plan.')).toBeVisible({ timeout: 15_000 })
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true })
/** The bar wears the tint of the active tab (Study: pale blue), so this is how a test sees Study lit. */
const studyLit = (page: Page) =>
  expect(page.getByTestId('tab-bar')).toHaveCSS('background-color', 'rgba(191, 216, 235, 0.95)')

test('Study: read, highlight, note, finish; everything updates and survives a relaunch', async ({
  page,
}) => {
  test.setTimeout(60_000) // a third of Psalm 23's reading time really passes, on top of the whole tour
  const backend = await signIn(page, { study: { psalmsDay: 6 } })
  const study = backend.study
  // Open three chapters first, so Recent shows its chips and the gold dot sits on Psalms (as the reference draws).
  for (const [book, chapter] of [
    ['JHN', 3],
    ['LUK', 2],
    ['PSA', 23],
  ] as const)
    await page.goto(`/reader?book=${book}&chapter=${chapter}`, { waitUntil: 'networkidle' })
  await page.goto('/study', { waitUntil: 'networkidle' })
  await ready(page)

  // Plans: the Continue card, the chips, the shelf and the week; the bar is up with Study lit.
  await expect(page.getByTestId('continue-label')).toHaveText('CONTINUE')
  await expect(page.getByTestId('continue-sub')).toHaveText('Day 6 · Psalm 23 · 3 min')
  await expect(page.getByTestId('continue-count')).toHaveText('5 / 30')
  await expect(page.getByLabel('0 day streak')).toBeVisible()
  await expect(page.getByLabel('0 mixed seeds in the bag')).toBeVisible()
  await expect(page.getByTestId('tab-bar')).toBeVisible()
  await studyLit(page)
  await settle(page)
  await shot(page, 'study-plans')

  // Bible: both testaments.
  await page.getByTestId('seg-1').click()
  await expect(page.getByTestId('book-PSA')).toBeVisible()
  await settle(page)
  await shot(page, 'study-bible-ot')
  await page.getByTestId('testament-1').click()
  await expect(page.getByTestId('book-JHN')).toBeVisible()
  await settle(page)
  await shot(page, 'study-bible-nt')
  await page.getByTestId('seg-0').click()

  // The "Your study" sheet.
  await page.getByLabel('Open your study').click()
  await expect(page.getByTestId('profile-chapters-line')).toBeVisible()
  await settle(page)
  await shot(page, 'study-profile')
  await page.getByTestId('profile-sheet').getByLabel('Close', { exact: true }).click()
  await expect(page.getByTestId('profile-sheet')).toBeHidden()

  // The Reader: no tab bar, today's plan chip, tap a verse, highlight it, take a note.
  await page.getByTestId('continue-read').click()
  await expect(page).toHaveURL(/\/reader\?book=PSA&chapter=23/)
  await expect(page.getByTestId('reader-title')).toHaveText('Psalm 23')
  await expect(page.getByTestId('reader-plan')).toHaveText('Psalms in 30 days · Day 6')
  await expect(page.getByTestId('tab-bar')).toBeHidden() // the tabs stay mounted underneath, out of sight
  await expect(page.getByText('Tap a verse to highlight it')).toBeVisible()
  await settle(page)
  await shot(page, 'reader')
  await page.getByTestId('verse-4').click()
  await expect(page.getByTestId('verse-actions')).toBeVisible()
  await page.getByTestId('color-FFE9A8').click()
  await expect(page.getByLabel(/^Verse 4, highlighted\./)).toBeVisible()
  // The color shows while the verse is still selected, as a shape behind the text.
  await expect(page.getByTestId('mark-4').first()).toHaveCSS(
    'background-color',
    'rgb(255, 233, 168)',
  )
  await settle(page)
  await shot(page, 'reader-verse-highlighted')
  await page.getByTestId('verse-note').click()
  await page.getByTestId('note-input').fill('Even in the valley.')
  await page.getByTestId('note-save').click()
  await expect(page.getByTestId('toast')).toHaveText('Note saved')
  await expect.poll(() => [...study.highlights]).toEqual([['PSA:23:4', '#FFE9A8']])
  await expect.poll(() => [...study.notes]).toEqual([['PSA:23:4', 'Even in the valley.']])

  // Its end is on screen and a third of its reading time passes: read, with a check beside the title and nothing else.
  await expect(page.getByLabel('Read today')).toBeVisible({ timeout: 20_000 })
  await page.getByLabel('Clear selection').click()
  await settle(page)
  await shot(page, 'reader-done')
  await expect.poll(() => study.log.size).toBe(1)
  await page.waitForTimeout(2500)
  expect(study.rpcs.filter((r) => r === 'complete_reading')).toHaveLength(1)

  // Back on Study: the card, the week, the streak and the seeds moved.
  await page.getByLabel('Back', { exact: true }).click({ timeout: 5000 })
  await expect(page.getByTestId('continue-label')).toHaveText('DONE TODAY')
  await expect(page.getByTestId('continue-sub')).toHaveText('Day 6 complete. See you tomorrow.')
  await expect(page.getByTestId('continue-count')).toHaveText('6 / 30')
  await expect(page.getByLabel('1 day streak')).toBeVisible()
  // one for Today's read goal, which this reading also finished; the chapter itself gives nothing
  await expect.poll(() => backend.goals.size).toBe(1)
  await expect(page.getByLabel('1 mixed seed in the bag')).toBeVisible()
  await settle(page)
  await shot(page, 'study-plans-after-read')

  // Plan detail: the bar stays up with Study lit.
  await page.getByTestId('plan-psalms-30').click()
  await expect(page).toHaveURL(/\/plan\?id=psalms-30/)
  await expect(page.getByTestId('plan-chip')).toHaveText('6 of 30 days')
  await expect(page.getByTestId('today-label')).toHaveText('DONE TODAY')
  await expect(page.getByTestId('more-days')).toHaveText('+ 21 more days')
  await studyLit(page)
  await settle(page)
  await shot(page, 'plan-detail-after-read')

  // Today: "Read Psalm 23" is ticked, from the plan.
  await tab(page, 'Today').click()
  await expect(page.getByRole('button', { name: /Read Psalm 23.*, done$/ })).toBeVisible({
    timeout: 15_000,
  })
  await expect.poll(() => [...backend.goals].filter((g) => g.endsWith(':read'))).toHaveLength(1)
  await settle(page)
  await shot(page, 'today-after-read')

  // Relaunch: everything is still there, and reopening the chapter sends nothing.
  await page.goto('/study', { waitUntil: 'networkidle' })
  await ready(page)
  await expect(page.getByTestId('continue-label')).toHaveText('DONE TODAY')
  await expect(page.getByLabel('1 day streak')).toBeVisible()
  await page.goto('/reader?book=PSA&chapter=23', { waitUntil: 'networkidle' })
  await expect(page.getByLabel(/^Verse 4, highlighted, has a note\./)).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.getByLabel('Read today')).toBeVisible()
  expect(study.rpcs.filter((r) => r === 'complete_reading')).toHaveLength(1)
  expect([...backend.gifts!.keys()]).toEqual([expect.stringMatching(/^goal:.*:read$/)])
  expect(pageErrors.get(page)).toEqual([])
})

test('Study: a reading finished offline is kept and sent once when the server is back', async ({
  page,
}) => {
  const backend = await signIn(page, { study: { psalmsDay: 6 } })
  const study = backend.study
  let down = true
  await page.route('**/rest/v1/rpc/complete_reading', (route) =>
    down ? route.abort('connectionrefused') : route.fallback(),
  )
  await page.goto('/reader?book=PSA&chapter=23', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('Read today')).toBeVisible({ timeout: 20_000 }) // optimistic: shown done while unsent
  await page.waitForTimeout(500)
  expect(study.log.size).toBe(0)

  // Still unsent after a relaunch, and still not asking to pay again.
  await page.goto('/study', { waitUntil: 'networkidle' })
  await ready(page)
  await expect(page.getByTestId('continue-label')).toHaveText('DONE TODAY')

  // The server is back: the app returns to the foreground and sends it, once.
  down = false
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(() => study.log.size, { timeout: 15_000 }).toBe(1)
  await expect // the phone has heard that it arrived
    .poll(() =>
      page.evaluate(
        (k) => (JSON.parse(localStorage.getItem(k) ?? '{}') as { outbox?: object[] }).outbox,
        `reading:v1:${USER}`,
      ),
    )
    .toEqual([])
  expect([...study.plans.get('psalms-30')!.completed]).toEqual([1, 2, 3, 4, 5, 6])

  // Replaying it (a second device, a reinstall) pays nothing more.
  await page.goto('/reader?book=PSA&chapter=23', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('Read today')).toBeVisible()
  await page.waitForTimeout(300)
  expect(study.rpcs.filter((r) => r === 'complete_reading')).toHaveLength(1)
  expect(pageErrors.get(page)).toEqual([])
})

test('Study: search finds a verse and opens the Reader at it; a book opens through its chapter picker', async ({
  page,
}) => {
  await signIn(page)
  await page.goto('/study', { waitUntil: 'networkidle' })
  await ready(page)
  await page.getByTestId('seg-1').click()
  await page.getByLabel('Search a verse or word').fill('shepherd shall not want')
  await expect(page.getByLabel(/^Psalms 23:1\./)).toBeVisible({ timeout: 15_000 })
  await settle(page)
  await shot(page, 'study-bible-search')
  await page.getByLabel(/^Psalms 23:1\./).click()
  await expect(page).toHaveURL(/\/reader\?book=PSA&chapter=23&verse=1/)
  await expect(page.getByTestId('verse-actions')).toBeVisible() // opened with the verse selected
  await page.getByLabel('Back', { exact: true }).click()
  await page.getByLabel('Search a verse or word').fill('') // back on the Bible segment with the search still typed in
  await page.getByTestId('book-GEN').click()
  await expect(page.getByTestId('chapter-sheet')).toBeVisible()
  await settle(page)
  await shot(page, 'study-chapter-picker')
  await page.getByTestId('chapter-3').click()
  await expect(page.getByTestId('reader-title')).toHaveText('Genesis 3')
  expect(pageErrors.get(page)).toEqual([])
})

test('Study: starting another plan asks first', async ({ page }) => {
  const backend = await signIn(page, { study: { psalmsDay: 6 } })
  await page.goto('/study', { waitUntil: 'networkidle' })
  await ready(page)
  await page.getByLabel('Browse all plans').click()
  await expect(page.getByTestId('browse-sheet')).toBeVisible()
  await settle(page)
  await shot(page, 'study-browse-plans')
  await page.getByTestId('start-luke-24').click()
  await expect(page.getByText('Switch to Gospel of Luke?')).toBeVisible()
  await settle(page)
  await shot(page, 'study-switch-plan')
  await page.getByTestId('switch-confirm').click()
  await expect(page).toHaveURL(/\/reader\?book=LUK&chapter=1/)
  await expect.poll(() => backend.study.plans.get('luke-24')?.active).toBe(true)
  expect(backend.study.plans.get('psalms-30')).toMatchObject({
    active: false,
    completed: [1, 2, 3, 4, 5],
  })
})

/** Where the shapes behind a verse are, and where its text is. */
const boxes = (page: Page, n: number) =>
  page.evaluate((n) => {
    const of = (id: string) => [...document.querySelectorAll(`[data-testid="${id}"]`)]
    const box = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })
    return {
      marks: of(`mark-${n}`).map((e) => box(e.getBoundingClientRect())),
      text: [...of(`verse-${n}`)[0].getClientRects()].map(box),
    }
  }, n)
/** Every line of the verse has its shape, which ends before the verses around it. */
async function wellDrawn(page: Page, n: number) {
  await expect
    .poll(async () => {
      const { marks, text } = await boxes(page, n)
      const before = (await boxes(page, n - 1)).text.at(-1)!
      const after = (await boxes(page, n + 1)).text[0]
      if (!marks.length || marks.length !== text.length) return `${marks.length} of ${text.length}`
      const first = marks[0],
        last = marks.at(-1)!
      if (Math.abs(first.left - (text[0].left - 2)) > 1) return 'starts elsewhere'
      if (Math.abs(last.right - (text.at(-1)!.right + 2)) > 1) return 'ends elsewhere'
      if (first.top < before.bottom - 12 && first.left < before.right) return 'over the last verse'
      if (last.bottom > after.top + 12 && last.right > after.left) return 'over the next verse'
      if (marks.some((m, i) => i && Math.abs(m.top - marks[i - 1].bottom) > 0.6)) return 'a seam'
      return marks.every((m, i) => m.top < text[i].top + 3 && m.bottom > text[i].bottom - 3)
        ? 'fine'
        : 'beside a line'
    })
    .toBe('fine')
}

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const name = `${size.width}x${size.height}`
  test(`Reader: several verses, soft shapes and translations, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    await signIn(page, { study: { psalmsDay: 6 } })
    await page.goto('/reader?book=JHN&chapter=3', { waitUntil: 'networkidle' })
    for (const n of [2, 3, 4]) await page.getByTestId(`verse-${n}`).click()
    await expect(page.getByTestId('verse-selection')).toHaveText('John 3:2-4')
    await page.getByTestId('color-CDE7FA').click()
    await page.getByTestId('verse-3').click()
    await page.getByTestId('color-FFE9A8').click()
    await expect(page.getByTestId('verse-selection')).toHaveText('2 verses')
    for (const n of [2, 3, 4]) await wellDrawn(page, n)
    await page.getByTestId('verse-6').click()
    await shot(page, `reader-several-${name}`)

    // a swipe that starts on a verse picks nothing
    await page.getByLabel('Clear selection').click()
    const touch = await page.context().newCDPSession(page)
    const at = (type: string, y?: number) =>
      touch.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: y == null ? [] : [{ x: 150, y }],
      })
    await at('touchStart', 400)
    for (const y of [385, 350, 300, 250]) await at('touchMove', y)
    await at('touchEnd')
    await page.waitForTimeout(300)
    await expect(page.getByTestId('verse-actions')).toHaveCount(0)

    // the shapes follow the text: another translation, another size, another width
    await page.getByRole('button', { name: 'Translation, KJV' }).click()
    await settle(page)
    await shot(page, `reader-translations-${name}`)
    await page.getByRole('radio', { name: /^WEB/ }).click()
    await expect(page.getByLabel(/^Verse 16\. For God so loved/)).toBeVisible()
    for (const n of [2, 3, 4]) await wellDrawn(page, n)
    await page.getByLabel('Text size').click()
    await page.getByTestId('size-2').click()
    await page.getByLabel('Close', { exact: true }).click({ position: { x: 20, y: 20 } })
    for (const n of [2, 3, 4]) await wellDrawn(page, n)
    await page.setViewportSize({ width: size.height, height: size.width })
    for (const n of [2, 3, 4]) await wellDrawn(page, n)
    await page.setViewportSize(size)
    for (const n of [2, 3, 4]) await wellDrawn(page, n)
    await shot(page, `reader-web-large-${name}`)

    // the choice holds for the next chapter and after a relaunch
    await page.goto('/reader?book=PSA&chapter=119', { waitUntil: 'networkidle' })
    await expect(page.getByRole('button', { name: 'Translation, WEB' })).toBeVisible()
    await page.getByTestId('verse-176').click()
    await expect(page.getByTestId('verse-selection')).toHaveText('Psalm 119:176')
    expect(pageErrors.get(page)).toEqual([])
  })
}
