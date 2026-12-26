// Every circle size, 1 to 6 (and an old one of 8), where the pixels are: nobody cut off, every face clear, the row centred, the
// counts, flames and portraits saying the same. The words and counts for every state: lib/circle-people.test.ts. Every other
// spec has a server without the shared streak; here it has one.
import { expect, test, type Page } from '@playwright/test'
import { BODY, FIRE_SEATS, HEAD } from '../apps/mobile/src/lib/circle-people'
import { crowd, type FakePerson, type referenceCircle } from './support/circle-backend'
import { pageErrors, signIn } from './support/signed-in'
import { day, missedYesterday, streakOf } from './support/streak-backend'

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

/** The other tabs stay mounted (inert) behind the one in front. */
const front = (page: Page) => page.locator(':not([inert] *)')
/** All boxes at once, so nothing moves in between. */
const boxes = (page: Page, sel: string) =>
  page
    .locator(sel)
    .and(front(page))
    .evaluateAll((els) =>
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
  line
    .slice(1)
    .forEach((b, i) =>
      expect(b.x, `${what}: nobody is over the next one`).toBeGreaterThan(
        line[i].x + line[i].width - 0.5,
      ),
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
  const seat = (i: number) => page.getByTestId(i ? `sheep-${i}` : 'sheep-main').and(front(page))
  const sheep: Box[] = []
  for (let i = 0; i < Math.min(n, FIRE_SEATS); i++) sheep.push((await seat(i).boundingBox())!)
  await expect(seat(sheep.length), 'nobody is left over').toHaveCount(0)
  const fire = (await page.getByTestId('fire-card').boundingBox())!
  const u = width / 299
  for (const [i, s] of sheep.entries()) {
    const body = part(s, BODY)
    const head = part(s, HEAD)
    expect(body.l, `sheep ${i} is on the screen`).toBeGreaterThanOrEqual(0)
    expect(body.r, `sheep ${i} is on the screen`).toBeLessThanOrEqual(width)
    expect(head.b, `the face of sheep ${i} is above the card`).toBeLessThan(fire.y - 12 * u)
    // drawn in this order from the back, so whoever came first stands in front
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
    expect(Math.min(b.width, b.height), 'a portrait is big enough to press').toBeGreaterThanOrEqual(
      44,
    )
  for (const [i, l] of (
    await boxes(page, '[data-testid^="member-"][data-testid$="-name"]')
  ).entries())
    expect(l.x + l.width / 2, `the name is under portrait ${i}`).toBeCloseTo(
      faces[i].x + faces[i].width / 2,
      0,
    )

  // the fire card says what the row shows
  const pips = await boxes(page, '[data-testid=pips] > *')
  expect(pips).toHaveLength(alone ? 0 : waited.length)
  await expect(page.locator('[data-testid^="member-"][aria-label$="lit the fire"]')).toHaveCount(
    lit,
  )
  if (!alone)
    await expect(page.getByTestId('pips')).toHaveAttribute(
      'aria-label',
      `${lit} of ${waited.length} lit`,
    )
  await wordsFit(
    page,
    ['fire-title', 'fire-subtitle'].slice(0, (await page.getByTestId('fire-subtitle').count()) + 1),
  )
  const words = (await page.getByTestId('fire-title').boundingBox())!
  const right = page.getByTestId(n === 1 ? 'invite' : 'pips')
  if (await right.count())
    expect(words.x + words.width).toBeLessThanOrEqual((await right.boundingBox())!.x + 1)
  if (alone) await expect(page.getByTestId('chip')).toHaveCount(0)
  else await expect(page.getByTestId('chip-text')).toHaveText(/^Day \d+ together$/)
  if (alone) await expect(page.getByText(/everyone|together|your circle|shepherds/i)).toHaveCount(0)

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
      const rest = n > 2 ? 1 : 0 // with three or more, one friend rests
      const code = (friends: string) =>
        'i' + friends.repeat(n).slice(0, n - 1 - rest) + 'r'.repeat(rest)
      const streak = streakOf(crowd(code('o')))
      const { days } = streak.data
      await signIn(page, { gifts: true, streak, circle: { people: streak.data.people } })
      const title = page.getByTestId('moment-title')
      const flames = async (lit: number) => {
        await page.waitForTimeout(1300) // the splash has faded
        const all = await boxes(page, '[data-testid^="person-"][aria-label]')
        expect(all).toHaveLength(n > 1 ? n : 0)
        await expect(page.getByTestId('person-in')).toHaveCount(n > 1 ? lit : 0)
        await expect(page.getByTestId('person-rest')).toHaveCount(rest)
        if (n > 1) centred(all, size.width, 'the flames')
        const button = (await page.getByRole('button', { name: 'Continue' }).boundingBox())!
        const last = (await page.getByTestId('week-row').boundingBox())!
        expect(last.y + last.height, 'all of it is above the button').toBeLessThanOrEqual(button.y)
      }
      if (n > 1) {
        await page.goto('/today', { waitUntil: 'networkidle' }) // mine is the first flame
        await expect(title).toHaveText(`You’re in. 1 of ${n - rest} so far.`, { timeout: 20_000 })
        await flames(1)
        await shot(page, `streak-first-${n}-${at}`)
      }
      // everyone the day waits for is in
      Object.assign(streak.data, {
        people: crowd(code('i')),
        n: 13,
        days: { ...days, [day(0)]: 'complete' },
        last: day(0),
      })
      streak.seen = { first: n > 1 ? day(0) : null, roll: day(1) }
      await page.goto('/today', { waitUntil: 'networkidle' })
      await expect(title).toHaveText(n > 1 ? 'Day 13, together.' : 'Day 13.', { timeout: 20_000 })
      await flames(n - rest)
      await shot(page, `streak-${n}-${at}`)
      await page.getByRole('button', { name: 'Continue' }).click()
      await expect(page).toHaveURL(/\/today$/) // it has closed: the next load is not cut off by it
      await expect(title).toHaveCount(0)

      // yesterday was missed
      Object.assign(streak.data, { ...missedYesterday(n === 1), n: 12, coins: 120 })
      streak.seen = { first: day(0), roll: day(2) }
      await page.goto('/today', { waitUntil: 'networkidle' })
      await expect(title).toHaveText('Your 12 day streak needs a repair.', { timeout: 20_000 })
      await expect(
        page.getByText(
          n > 1 ? 'Someone in your circle missed yesterday.' : 'You missed yesterday.',
        ),
      ).toBeVisible()
      await expect(page.getByText('Anyone in your circle can repair it.')).toHaveCount(
        n > 1 ? 1 : 0,
      )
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

for (const n of SIZES)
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
