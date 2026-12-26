// A cold start with nothing saved, on every signed-in screen, while the server takes each connection and never answers, and while
// there is no connection at all. Within 15 seconds each one shows what it can or offers "Try again": never blank, never a spinner,
// never the splash, and never a screen that cannot be left.
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { CIRCLE_ROW, SESSION, signIn, SUPABASE, USER } from './support/signed-in'
import { fakeStreak } from './support/streak-backend'

/** What each screen has to end in, with nothing saved and with the circle of the last visit saved. */
const RETRY = 'Try again'
const SCREENS: [path: string, bare: string, saved?: string][] = [
  ['/today', RETRY],
  ['/quests', 'Today’s Harvest'],
  ['/quests?tab=season', 'A story you walk together.'],
  ['/circle', RETRY],
  ['/study', RETRY],
  ['/pasture', RETRY],
  ['/plan?id=psalms-30', 'Your days'],
  ['/seeds', RETRY],
  ['/streak', RETRY],
  ['/profile', RETRY],
  ['/edit-profile', 'Display name'],
  ['/sheep-creator', 'YOUR CLOSET'],
  ['/reader?book=JHN&chapter=3', 'Nicodemus'],
  ['/session?id=q3', '1 / '],
  ['/together', RETRY], // nothing to show: Today
  ['/bible', RETRY],
  ['/guided', RETRY],
  ['/chat', RETRY, 'How are you feeling?'],
  ['/chat-history', RETRY],
  ['/reflect?mode=day', RETRY],
  ['/prayer', RETRY, 'Share request'],
  ['/verse-reflections?book=JHN&chapter=3&verse=16', RETRY],
  ['/celebrate', RETRY, 'Continue'],
]
// The circle of the last visit, saved on the device. Without it the screens that need one lead to Today.
const SAVED = JSON.stringify({
  user: USER,
  entries: { circle: { key: ['circle', USER], data: CIRCLE_ROW } },
})
const LIMIT_MS = 15_000

/** Why the screen in front is not finished yet; null when it is. */
const waitingFor = (page: Page) =>
  page.evaluate(() => {
    const shown = (e: Element) => !e.closest('[inert]') && e.getBoundingClientRect().width > 0
    const any = (sel: string) => [...document.querySelectorAll(sel)].some(shown)
    if ([...document.images].some((i) => i.src.includes('splash-icon') && shown(i))) return 'splash'
    if (any('[role=progressbar]:not([aria-label]) svg circle, [aria-label^="Loading"]'))
      return 'spinner'
    if (any('[data-testid$="-waiting"], [data-testid=circle-loading], [data-testid=bone]'))
      return 'placeholder'
    return any('[role=button], [role=tab], a, button') ? null : 'blank'
  })
/** Screens stay mounted (inert) behind the one in front. */
const front = (page: Page) => page.locator(':not([inert] *)')

async function check(context: BrowserContext, path: string, ends: string) {
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(path)
  const from = Date.now() // on a phone the app is already there: a slow runner's download is not the wait
  await expect
    .poll(() => waitingFor(page), {
      message: `${path} is still waiting`,
      timeout: LIMIT_MS - (Date.now() - from),
      intervals: [250],
    })
    .toBeNull()
  await expect(page.getByText(ends).and(front(page)).first(), `${path} says so`).toBeVisible()
  await expect(page.getByText(/TypeError|AbortError|undefined|NaN/)).toHaveCount(0)
  expect(errors, path).toEqual([])
  await page.close()
}

for (const [name, answer] of [
  ['the server never answers', undefined],
  ['there is no connection', 'internetdisconnected'],
] as const)
  for (const saved of [null, SAVED])
    test(`every screen ends in content or "Try again" when ${name}, ${saved ? 'with a circle saved' : 'with nothing saved'}`, async ({
      context,
    }) => {
      test.setTimeout(240_000)
      await context.addInitScript(
        ([s, queries]) => {
          localStorage.setItem('sb-127-auth-token', s!)
          if (queries) localStorage.setItem('saved-queries:v1', queries)
        },
        [JSON.stringify(SESSION), saved],
      )
      await context.route(`${SUPABASE}/**`, (route) => (answer ? route.abort(answer) : undefined))
      await context.route('https://bible-api.com/**', (route) =>
        answer ? route.abort(answer) : undefined,
      )
      // a few at a time: most of it is waiting
      for (let i = 0; i < SCREENS.length; i += 4)
        await Promise.all(
          SCREENS.slice(i, i + 4).map(([path, bare, withCircle]) =>
            check(context, path, (saved && withCircle) || bare),
          ),
        )
    })

test('"Try again" asks again, and the screen is there once the server answers', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await signIn(page, { gifts: true, streak: fakeStreak([true]) })
  let silent = true
  await page.route(`${SUPABASE}/**`, (route) => (silent ? undefined : route.fallback()))
  await page.goto('/streak')
  const retry = page.getByRole('button', { name: RETRY })
  await expect(retry).toBeVisible({ timeout: LIMIT_MS })
  await retry.click()
  await expect(retry).toHaveCount(0)
  await expect(retry).toBeVisible({ timeout: LIMIT_MS }) // still silent: said again, not a spinner for ever
  silent = false
  await retry.click()
  await expect(page.getByLabel('Previous month')).toBeVisible()
})
