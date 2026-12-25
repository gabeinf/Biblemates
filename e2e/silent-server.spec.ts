// A cold start with nothing saved, on every signed-in screen, while the server takes each connection and never answers, and while
// there is no connection at all. Within 15 seconds each one shows what it can or offers "Try again": never blank, never a spinner,
// never the splash, and never a screen that cannot be left.
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { CIRCLE_ROW, SESSION, SUPABASE, USER } from './support/signed-in'

const SCREENS = [
  '/today',
  '/quests',
  '/quests?tab=season',
  '/circle',
  '/study',
  '/pasture',
  '/plan?id=psalms-30',
  '/seeds',
  '/streak',
  '/profile',
  '/edit-profile',
  '/sheep-creator',
  '/reader?book=JHN&chapter=3',
  '/session?id=q3',
  '/together',
  '/bible',
  '/guided',
  '/chat',
  '/chat-history',
  '/reflect?mode=day',
  '/prayer',
  '/verse-reflections?book=JHN&chapter=3&verse=16',
  '/celebrate',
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
    const words = [...document.querySelectorAll('body *')].filter(
      (e) => !e.children.length && e.textContent?.trim() && shown(e),
    )
    return words.length > 1 && any('[role=button], [role=tab], a, button') ? null : 'blank'
  })

async function check(context: BrowserContext, path: string) {
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const from = Date.now()
  await page.goto(path)
  await expect
    .poll(() => waitingFor(page), {
      message: `${path} is still waiting`,
      timeout: LIMIT_MS - (Date.now() - from),
      intervals: [250],
    })
    .toBeNull()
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
        await Promise.all(SCREENS.slice(i, i + 4).map((path) => check(context, path)))
    })
