// Every signed-in screen opened by a link, with nothing behind it: it shows something, it can be left, and it leads to a tab with the
// tab bar on it. Then the normal way: opened from a tab, twice in a row, and back.
import { expect, test, type Page } from '@playwright/test'
import { at, fakePasture, grownFarm } from './support/pasture-backend'
import { pageErrors, roadToBethlehem, signIn } from './support/signed-in'
import { fakeStreak } from './support/streak-backend'

const NOON = at('2026-12-23T11:00:00Z')
/** Screens stay mounted (inert) behind the one in front. */
const front = (page: Page) => page.locator(':not([inert] *)')
const bar = (page: Page) => page.getByTestId('tab-bar').and(front(page))
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).and(front(page))

async function start(page: Page) {
  const streak = fakeStreak([false, true])
  streak.seen = { roll: '2099-01-01', first: '2099-01-01', repair: '2099-01-01' } // no full-screen moments here
  const me = await signIn(page, {
    gifts: true,
    clothes: ['wool:cream:first'],
    season: roadToBethlehem(),
    streak,
    study: { psalmsDay: 6 },
    circle: {},
  })
  await fakePasture(page, { rev: 1, state: grownFarm(NOON), now: NOON, gifts: me.gifts })
}
/** A normal tab: its bar is there and can be used. */
async function onTab(page: Page, tab: RegExp) {
  await expect(page).toHaveURL(tab)
  await expect(bar(page)).toBeVisible()
  await expect(bar(page)).not.toHaveCSS('pointer-events', 'none')
}

test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

/** The link, what leaves the screen, and the tab it leads to. */
const LINKED: [string, string, RegExp][] = [
  ['/streak', 'Back to Today', /\/today$/],
  ['/profile', 'Back to Circle', /\/circle$/],
  ['/chat', 'Back to Today', /\/today$/],
  ['/chat-history', 'Back to Today', /\/today$/],
  ['/sheep-creator', 'Close', /\/today$/],
  ['/reader?book=JHN&chapter=3', 'Back', /\/study$/],
  ['/notes', 'Back', /\/study$/],
  ['/session?id=q3', 'Leave', /\/quests$/],
  ['/session?id=pray', 'Leave', /\/today$/],
  ['/plan?id=psalms-30', 'Back to Study', /\/study$/],
  ['/plan?id=nope', 'Back to Study', /\/study$/],
  ['/celebrate', 'Continue', /\/pasture$/],
]
for (const [path, out, tab] of LINKED)
  test(`${path} can be left when opened by a link`, async ({ page }) => {
    await start(page)
    await page.goto(path)
    const leave = button(page, out)
    await expect(leave).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(1300) // the splash has faded
    await leave.dblclick()
    await onTab(page, tab)
  })

test('links that lead nowhere, or show nothing, open a tab', async ({ page }) => {
  await start(page)
  for (const [path, tab] of [
    ['/session?id=nope', /\/today$/],
    ['/together', /\/today$/],
    ['/paywall', /\/today$/], // our own paywalls are gone: Superwall's opens over a screen
    ['/onboarding/14', /\/today$/],
    ['/onboarding/13', /\/today$/], // the app closed before the end of onboarding and opened again
    ['/circle-setup', /\/today$/], // only without a circle
    ['/no-such-page', /\/today$/],
    ['/season-event', /\/quests$/],
    ['/seeds', /\/pasture$/],
    ['/prayer', /\/circle$/],
    ['/home', /\/today$/],
  ] as const) {
    await page.goto(path)
    await expect(page).toHaveURL(tab, { timeout: 20_000 })
    await onTab(page, tab)
  }
})

test('links to pages that moved open what took their place, and that can be left', async ({
  page,
}) => {
  await start(page)
  for (const [path, to, out, tab] of [
    ['/guided', /\/session\?id=read/, 'Leave', /\/today$/],
    ['/bible?book=JHN&chapter=3&verse=16', /\/reader\?.*verse=16/, 'Back', /\/study$/],
    ['/bible', /\/reader$/, 'Back', /\/study$/],
    ['/reflect?mode=day', /\/notes\?tab=reflections/, 'Back', /\/study$/],
    [
      '/verse-reflections?book=JHN&chapter=3&verse=16',
      /\/notes\?tab=reflections/,
      'Back',
      /\/study$/,
    ],
  ] as const) {
    await page.goto(path)
    await expect(page).toHaveURL(to, { timeout: 20_000 })
    await page.waitForTimeout(1300)
    // the reminder is about the circle's study, also for who has a plan of their own
    if (path === '/guided')
      await expect(front(page).getByText(/There was a man of the Pharisees/)).toBeVisible()
    await button(page, out).click()
    await onTab(page, tab)
  }
})

test('every tab, from every tab, by a double tap, and again after a relaunch', async ({ page }) => {
  test.setTimeout(120_000)
  await start(page)
  await page.goto('/today', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1300)
  const names = [
    'Quests',
    'Circle',
    'Study',
    'Today',
    'Pasture',
    'Study',
    'Quests',
    'Today',
    'Circle',
    'Today',
  ]
  for (const name of names) {
    await bar(page)
      .getByRole('tab', { name: new RegExp(`^${name}`) })
      .dblclick()
    await onTab(page, new RegExp(`/${name.toLowerCase()}$`))
    expect((await page.locator('body').innerText()).trim().length).toBeGreaterThan(20)
  }
  for (const name of ['pasture', 'quests', 'today', 'circle', 'study']) {
    await page.goto(`/${name}`)
    await page.reload()
    await expect(bar(page)).toBeVisible({ timeout: 20_000 })
    await onTab(page, new RegExp(`/${name}$`))
  }
})

test('a double tap opens one screen, and one step back closes it', async ({ page }) => {
  await start(page)
  await page.goto('/today', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1300)
  await page.getByTestId('goal-pray').dblclick()
  await expect(page).toHaveURL(/\/session/)
  await button(page, 'Leave').click()
  await onTab(page, /\/today$/)
  await bar(page)
    .getByRole('tab', { name: /^Quests/ })
    .click()
  await page.getByTestId('card-memorize-verse').dblclick()
  await expect(page).toHaveURL(/\/session/)
  await page.goBack()
  await onTab(page, /\/quests$/)
  await bar(page)
    .getByRole('tab', { name: /^Circle/ })
    .click()
  await button(page, 'Menu').dblclick()
  await expect(page).toHaveURL(/\/profile$/)
  await page.goBack()
  await onTab(page, /\/circle$/)
  // the day count and the flame both open the streak
  for (const name of ['Day 12 together', 'Streak']) {
    await button(page, name).dblclick()
    await expect(page).toHaveURL(/\/streak$/)
    await page.goBack()
    await onTab(page, /\/circle$/)
  }
})

test('a player without a circle opens the streak from the Circle tab, and comes back', async ({
  page,
}) => {
  await signIn(page, { noCircle: true })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  const flame = page.getByRole('button', { name: /streak$/i })
  await expect(flame).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(1300)
  await flame.dblclick()
  await expect(page).toHaveURL(/\/streak$/)
  await page.goBack()
  await onTab(page, /\/circle$/)
})
