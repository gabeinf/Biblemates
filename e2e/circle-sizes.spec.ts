// Every circle size, 1 to 6 (and an old one of 8), where the pixels are: nobody cut off, every face clear, the row centred, the
// counts, flames and portraits saying the same. The words and counts for every state: lib/circle-people.test.ts. Every other
// spec has a server without the shared streak; here it has one.
import { expect, test, type Page } from '@playwright/test'
import { BODY, FIRE_SEATS, HEAD } from '../apps/mobile/src/lib/circle-people'
import { crowd, type FakePerson, type referenceCircle } from './support/circle-backend'
import { pageErrors, signIn } from './support/signed-in'
import { missedYesterday, streakOf } from './support/streak-backend'

const SCREENS = [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
  { width: 430, height: 932 },
]
const SIZES = [1, 2, 3, 4, 5, 6]
type Box = { x: number; y: number; width: number; height: number }
type Fake = ReturnType<typeof referenceCircle>

test.beforeEach(() => test.setTimeout(60_000))
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/circle/11-${name}.png`, animations: 'disabled' })
const part = (b: Box, [l, t, r, d]: readonly number[]) => ({
  l: b.x + b.width * l,
  t: b.y + b.height * t,
  r: b.x + b.width * r,
  b: b.y + b.height * d,
})
const overlap = (a: ReturnType<typeof part>, b: ReturnType<typeof part>) =>
  Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) *
  Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))

/** All boxes at once, so nothing moves in between. */
const boxes = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((els) =>
    els.map((e) => {
      const { x, y, width, height } = e.getBoundingClientRect()
      return { x, y, width, height }
    }),
  )

/** One line of things: evenly spaced, and as far from the left edge as from the right. */
function centred(line: Box[], width: number, what: string) {
  const mid = line.map((b) => b.x + b.width / 2)
  expect((mid[0] + mid.at(-1)!) / 2, `${what} is centred`).toBeCloseTo(width / 2, 0)
  const gaps = mid.slice(1).map((m, i) => m - mid[i])
  for (const g of gaps) expect(Math.abs(g - gaps[0]), `${what} is evenly spaced`).toBeLessThan(1)
  line.slice(1).forEach((b, i) =>
    expect(b.x, `${what}: nobody touches the next one`).toBeGreaterThan(line[i].x + line[i].width),
  )
}
const lines = (all: Box[]) =>
  [...new Set(all.map((b) => Math.round(b.y)))].map((y) => all.filter((b) => Math.round(b.y) === y))

/** No words are cut, except a name, which ends in dots inside its own place. */
async function wordsFit(page: Page, ids: string[]) {
  for (const id of ids) {
    const over = await page
      .getByTestId(id)
      .evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])
    expect(Math.max(...over), `${id} fits`).toBeLessThanOrEqual(1)
  }
}

async function checkCircle(page: Page, people: FakePerson[]) {
  const n = people.length
  const { width } = page.viewportSize()!
  const waited = people.filter((p) => p.in || p.counts)
  const lit = people.filter((p) => p.in).length
  const alone = !waited.some((p) => p !== people[0])

  // the scene
  const main = await boxes(page, '[data-testid=sheep-main]')
  const rest = await boxes(page, '[data-testid^="sheep-"]:not([data-testid=sheep-main])')
  const sheep = [...main, ...rest.sort((a, b) => a.y + a.height - (b.y + b.height)).reverse()]
  expect(sheep).toHaveLength(Math.min(n, FIRE_SEATS))
  const fire = (await page.getByTestId('fire-card').boundingBox())!
  const u = width / 299
  for (const [i, s] of sheep.entries()) {
    const body = part(s, BODY)
    const head = part(s, HEAD)
    expect(body.l, `sheep ${i} is on the screen`).toBeGreaterThanOrEqual(0)
    expect(body.r, `sheep ${i} is on the screen`).toBeLessThanOrEqual(width)
    expect(head.b, `the face of sheep ${i} is above the card`).toBeLessThan(fire.y - 12 * u)
    // whoever stands lower on the screen is in front
    for (const [j, f] of sheep.slice(0, i).entries())
      expect(overlap(head, part(f, BODY)), `sheep ${j} leaves the face of ${i} clear`).toBe(0)
  }

  // the row of portraits
  const faces = await boxes(page, '[data-testid^="member-"][data-testid$="-av"]')
  expect(faces).toHaveLength(n)
  const row = lines(faces)
  expect(row.map((l) => l.length)).toEqual(n > 6 ? [6, n - 6] : [n])
  for (const line of row) centred(line, width, 'the row')
  for (const b of await boxes(page, '[data-testid^="member-"][role=button]'))
    expect(Math.min(b.width, b.height), 'a portrait is big enough to press').toBeGreaterThanOrEqual(44)
  for (const [i, l] of (await boxes(page, '[data-testid^="member-"][data-testid$="-name"]')).entries())
    expect(l.x + l.width / 2, `the name is under portrait ${i}`).toBeCloseTo(
      faces[i].x + faces[i].width / 2,
      0,
    )

  // the fire card says what the row shows
  const pips = await boxes(page, '[data-testid=pips] > *')
  expect(pips).toHaveLength(alone ? 0 : waited.length)
  await expect(page.locator('[data-testid^="member-"][aria-label$="lit the fire"]')).toHaveCount(lit)
  if (!alone)
    await expect(page.getByTestId('pips')).toHaveAttribute('aria-label', `${lit} of ${waited.length} lit`)
  await wordsFit(page, ['fire-title', 'fire-subtitle'].slice(0, (await page.getByTestId('fire-subtitle').count()) + 1))
  const words = (await page.getByTestId('fire-title').boundingBox())!
  const right = page.getByTestId(n === 1 ? 'invite' : 'pips')
  if (await right.count())
    expect(words.x + words.width).toBeLessThanOrEqual((await right.boundingBox())!.x + 1)
  await expect(page.getByTestId('chip-text')).toHaveText(alone ? /^Day \d+$/ : /^Day \d+ together$/)
  if (alone)
    await expect(page.getByText(/everyone|together|your circle|shepherds/i)).toHaveCount(0)

  // nothing runs off the side
  for (const b of await boxes(page, '[data-testid=panel] [data-testid]')) {
    expect(b.x).toBeGreaterThanOrEqual(-1)
    expect(b.x + b.width).toBeLessThanOrEqual(width + 1)
  }
}

/** The tab comes to the front again: it asks the server anew. */
const lookAgain = (page: Page) =>
  page.evaluate(() => {
    for (const v of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
      document.dispatchEvent(new Event('visibilitychange'))
    }
  })
const members = (page: Page) => page.locator('[data-testid^="member-"][role=button]')

for (const size of SCREENS) {
  const at = `${size.width}x${size.height}`
  for (const n of SIZES) {
    test(`${n} around the fire, and then one more or one less, at ${at}`, async ({ page }) => {
      await page.setViewportSize(size)
      let fake: Fake | undefined
      const show = async (code: string) => {
        const people = crowd(code)
        fake!.setPeople(people)
        await lookAgain(page)
        await expect(members(page)).toHaveCount(code.length)
        await page.waitForTimeout(700) // they have slid to their places
        await checkCircle(page, people)
      }
      const people = crowd('i'.repeat(n))
      await signIn(page, {
        gifts: true,
        streak: streakOf(people),
        circle: { people, onBackend: (b) => (fake = b) },
      })
      await page.goto('/circle', { waitUntil: 'networkidle' })
      await expect(page.getByText(n > 1 ? 'Bonfire night' : 'Your fire is lit.')).toBeVisible({
        timeout: 20_000,
      })
      await expect(members(page)).toHaveCount(n)
      await page.waitForTimeout(700)
      await checkCircle(page, people)
      await shot(page, `circle-${n}-${at}`)

      await show('i' + 'o'.repeat(n - 1))
      if (n > 1) await show('o' + 'r'.repeat(n - 1)) // alone among friends who rest
      if (n > 2) await show('oir' + 'o'.repeat(n - 3))
      await shot(page, `circle-mixed-${n}-${at}`)
      if (n < 6) await show('i'.repeat(n) + 'n') // a friend joins
      await show('i'.repeat(Math.max(1, n - 1))) // one leaves
    })

    test(`the streak screens agree with a circle of ${n}, at ${at}`, async ({ page }) => {
      await page.setViewportSize(size)
      const rested = n > 2 // with three or more, one friend rests
      const people = crowd('i' + 'i'.repeat(n - 1).replace(/i$/, rested ? 'r' : 'i'))
      const streak = streakOf(people, { n: 13 })
      streak.seen = {}
      await signIn(page, { gifts: true, streak, circle: { people } })
      await page.goto('/today', { waitUntil: 'networkidle' })
      const title = page.getByTestId('moment-title')
      await expect(title).toHaveText(n > 1 ? 'Day 13, together.' : 'Day 13.', { timeout: 20_000 })
      await page.waitForTimeout(1300) // the splash has faded
      await expect(page.locator('[data-testid^="person-"][aria-label]')).toHaveCount(n > 1 ? n : 0)
      await expect(page.getByTestId('person-in')).toHaveCount(n > 1 ? n - (rested ? 1 : 0) : 0)
      await expect(page.getByTestId('person-rest')).toHaveCount(rested ? 1 : 0)
      if (n > 1) {
        const row = lines(await boxes(page, '[data-testid^="person-"][aria-label]'))
        expect(row).toHaveLength(1)
        centred(row[0].map((b) => ({ ...b, width: b.width - 1 })), size.width, 'the flames')
      }
      await shot(page, `streak-${n}-${at}`)
      await page.getByRole('button', { name: 'Continue' }).click()

      Object.assign(streak.data, { ...missedYesterday(n === 1), n: 12, coins: 120 })
      await page.goto('/today', { waitUntil: 'networkidle' })
      await expect(title).toHaveText('Your 12 day streak needs a repair.', { timeout: 20_000 })
      await expect(
        page.getByText(n > 1 ? 'Someone in your circle missed yesterday.' : 'You missed yesterday.'),
      ).toBeVisible()
      await expect(page.getByText('Anyone in your circle can repair it.')).toHaveCount(n > 1 ? 1 : 0)
      await page.waitForTimeout(1300)
      await shot(page, `repair-${n}-${at}`)
    })
  }
}

test('an old circle of eight: everyone is in the row and in the count, six at the fire', async ({
  page,
}) => {
  await page.setViewportSize(SCREENS[0])
  const people = crowd('iiioooio')
  await signIn(page, { gifts: true, streak: streakOf(people), circle: { people } })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('fire-subtitle')).toHaveText('4 of 8 are in', { timeout: 20_000 })
  await expect(page.getByTestId('more')).toHaveText('+2')
  await page.waitForTimeout(700)
  await checkCircle(page, people)
  await shot(page, 'circle-8-375x667')
})

test('names: long, emoji, none, and two people who share one', async ({ page }) => {
  await page.setViewportSize(SCREENS[0])
  const people = crowd('ioiooo', [
    'Ruth Miller',
    'Maximiliana-Alexandrina Sophie',
    'Sam Lee',
    'Sam Ortiz',
    '🌻🌻',
    null,
  ])
  await signIn(page, { gifts: true, streak: streakOf(people), circle: { people } })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('fire-subtitle')).toHaveText('2 of 6 are in', { timeout: 20_000 })
  await page.waitForTimeout(700)
  await checkCircle(page, people)
  await expect(page.getByTestId('member-2-name')).toHaveText('Sam L.')
  await expect(page.getByTestId('member-3-name')).toHaveText('Sam O.')
  await expect(page.getByTestId('member-5-name')).not.toHaveText('')
  await shot(page, 'circle-names-375x667')
})

for (const n of [1, 2, 6])
  test(`an empty wall, and a post by someone who left, in a circle of ${n}`, async ({ page }) => {
    await page.setViewportSize(SCREENS[0])
    const people = crowd('i'.repeat(n))
    let fake: Fake | undefined
    const requests: { id: string; userId: string; body: string; createdAt: string }[] = []
    await signIn(page, {
      gifts: true,
      streak: streakOf(people),
      circle: { people, requests, onBackend: (b) => (fake = b) },
    })
    await page.goto('/circle', { waitUntil: 'networkidle' })
    await expect(
      page.getByText(n > 1 ? 'What can your circle pray for?' : 'What would you like to pray for?'),
    ).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('What has God done?')).toBeVisible()
    await shot(page, `wall-empty-${n}-375x667`)
    requests.push({
      id: 'old',
      userId: '00000000-0000-4000-8000-00000000dead',
      body: 'Pray for my move.',
      createdAt: new Date().toISOString(),
    })
    fake!.setPeople(people)
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByText('Pray for my move.')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText(/undefined|null/)).toHaveCount(0)
    await shot(page, `wall-left-${n}-375x667`)
  })
