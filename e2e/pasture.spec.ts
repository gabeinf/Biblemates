// The Pasture tab end to end on the web export: the real game, the real sync, a fake server.
// Reduced motion is on (playwright.config.ts), so rides and nights are cuts.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { at, fakePasture, farmDay, grownFarm } from './support/pasture-backend'
import { pageErrors, signIn } from './support/signed-in'

const NOON = at('2026-12-23T11:00:00Z')
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
const open = async (page: Page) => {
  await page.goto('/pasture', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('pasture-world')).toBeVisible({ timeout: 20_000 })
}
const bar = (page: Page) => page.getByTestId('tab-bar')
const barAway = (page: Page) => expect(bar(page)).toHaveCSS('pointer-events', 'none')
const barBack = (page: Page) => expect(bar(page)).not.toHaveCSS('pointer-events', 'none')
/**
 * A real tap on something drawn in the world, dragged into view first. Its label is there for screen readers and lets
 * fingers through. High on the building: an animal may stand before its door.
 */
const tapPlace = async (page: Page, name: string) => {
  const place = page.getByRole('button', { name })
  const middle = async () => {
    const b = (await place.boundingBox())!
    return [b.x + b.width / 2, b.y + b.height * 0.3]
  }
  for (let i = 0; i < 6 && (await middle())[0] < 40; i++) {
    await page.mouse.move(60, 480)
    await page.mouse.down()
    await page.mouse.move(300, 480, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(120)
  }
  const [x, y] = await middle()
  await page.mouse.click(x, y)
}

test.beforeEach(() => test.setTimeout(60_000)) // software-rendered Skia is slow on CI
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

test('a new player hears the story, takes the axe, and finds the farm again after a relaunch', async ({
  page,
}) => {
  await signIn(page)
  const db = await fakePasture(page)
  await open(page)
  await expect(page.getByText('GENESIS 8:22')).toBeVisible()
  await shot(page, 'pasture-story')
  await barAway(page) // a story has the whole screen
  await page.waitForTimeout(400) // a scene ignores a tap in its first moment, so a double tap cannot skip a line
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: 'Let’s rebuild it' }).click()
  await expect(page.getByText('Chop 50 wood')).toBeVisible()
  await barBack(page)
  await shot(page, 'pasture-ruined')
  await page.getByRole('button', { name: 'Open tools' }).click()
  await page.getByRole('button', { name: 'Axe', exact: true }).click()
  await barAway(page) // so does a tool
  await expect.poll(() => db.state?.intro, { timeout: 10_000 }).toBe(1)

  await open(page)
  await expect(page.getByText('Chop 50 wood')).toBeVisible()
  expect(db.refused).toEqual([])
})

test('buying seeds pays the server once, and leaving gives the tab bar back', async ({ page }) => {
  await signIn(page)
  const db = await fakePasture(page, {
    rev: 4,
    state: grownFarm(NOON, { place: 'town', cam: 0 }),
    now: NOON,
  })
  await open(page)
  await shot(page, 'pasture-town')
  await tapPlace(page, 'Barnaby’s seed shop')
  await expect(page.getByRole('heading', { name: 'SEED SHOP' })).toBeVisible()
  await barAway(page)
  await page.waitForTimeout(500)
  await shot(page, 'pasture-shop')
  await page.getByRole('button', { name: /^Buy.*carrot/i }).click()
  await expect
    .poll(() => db.events)
    .toEqual([expect.objectContaining({ t: 'seed', k: 'carrot', c: 20 })])
  expect(db).toMatchObject({ rev: 5, coins: 620, refused: [] })
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await barBack(page)
  await page.getByRole('tab', { name: 'Today' }).click()
  await expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 })
  await barBack(page)
  // time enough for a second send: still one event, one price
  await page.waitForTimeout(2000)
  expect(db.events).toHaveLength(1)
  expect(db).toMatchObject({ coins: 620, refused: [] })
})

test('a dawn sells the box, and nothing before it does', async ({ page }) => {
  await signIn(page)
  const db = await fakePasture(page, {
    rev: 1,
    state: grownFarm(NOON, { bag: {}, box: { wheat: 6 } }),
    now: NOON,
  })
  await open(page)
  await expect(page.getByLabel(/^Spring 3,/)).toBeVisible()
  await page.waitForTimeout(2000) // a sale would have been sent by now
  expect(db.events).toEqual([])
  expect(db.coins).toBe(640)
  db.now = at('2026-12-24T07:00:00Z')
  await open(page)
  await expect(page.getByRole('heading', { name: 'GOOD MORNING!' })).toBeVisible()
  await shot(page, 'pasture-morning')
  await page.getByRole('button', { name: 'Collect coins' }).click()
  await expect(page.getByLabel(/^Spring 4,/)).toBeVisible()
  await expect.poll(() => db.events).toEqual([expect.objectContaining({ t: 'sale', c: 84 })])
  await page.waitForTimeout(2000)
  expect(db.events).toHaveLength(1)
  expect(db.coins).toBe(724)
})

test('late at night the shops are shut and the bar is dark', async ({ page }) => {
  const now = at('2026-12-23T23:30:00Z')
  await signIn(page)
  await fakePasture(page, { rev: 1, state: grownFarm(now, { place: 'town', cam: 0 }), now })
  await open(page)
  await tapPlace(page, 'Tubal’s tool shop')
  await expect(page.getByText('Closed for the night. Tubal opens at 6 AM.')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.getByRole('heading', { name: 'TOOL SHOP' })).toHaveCount(0)
  await barBack(page)
  await expect(bar(page)).toHaveCSS('background-color', 'rgba(46, 71, 64, 0.95)')
  await shot(page, 'pasture-late')
})

test('a night seen from the evening into the next one ends in the evening', async ({ page }) => {
  await signIn(page)
  const now = at('2026-12-24T21:00:00Z')
  await fakePasture(page, {
    rev: 1,
    state: grownFarm(now, { fd: farmDay(now) - 1, saw: now / 3600_000 - 24, box: { wheat: 6 } }),
    now,
  })
  await open(page)
  await expect(page.getByRole('heading', { name: 'GOOD EVENING!' })).toBeVisible()
  await shot(page, 'pasture-good-evening')
  await page.getByRole('button', { name: 'Collect coins' }).click()
  await expect(page.getByLabel(/^Spring 4,/)).toBeVisible()
  expect(await brightness(page)).toBeLessThan(150)
})

test('back after five days at 9 PM: one good evening, one sale, and the farm is up to date', async ({
  page,
}) => {
  await signIn(page)
  const now = at('2026-12-28T21:00:00Z')
  const db = await fakePasture(page, {
    rev: 1,
    state: grownFarm(now, { fd: farmDay(now) - 5, saw: now / 3600_000 - 120, box: { wheat: 6 } }),
    now,
  })
  await open(page)
  await expect(page.getByRole('heading', { name: 'GOOD EVENING!' })).toBeVisible()
  await shot(page, 'pasture-back-after-five-days')
  await page.getByRole('button', { name: 'Collect coins' }).dblclick()
  await barBack(page)
  await expect(page.getByLabel(/^Spring 8,/)).toBeVisible()
  await page.waitForTimeout(2000)
  expect(db.events.filter((e) => e.t === 'sale')).toHaveLength(1)
  expect(db.refused).toEqual([])
  await page.getByRole('tab', { name: 'Today' }).click()
  await expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 })
})

test('from Today to the pasture at night the bar only ever darkens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const now = new Date()
  now.setHours(23, 0, 0, 0)
  await page.clock.install({ time: now }) // before the farm is open there is only the phone's clock
  await signIn(page)
  await fakePasture(page, {
    rev: 1,
    state: grownFarm(now.getTime()),
    now: at('2026-12-23T23:00:00Z'),
  })
  await page.goto('/today')
  await expect(page.getByTestId('path-card')).toBeVisible({ timeout: 20_000 })
  await page.evaluate(() => {
    const seen: number[] = []
    ;(window as unknown as { seen: number[] }).seen = seen
    const note = () => {
      const bar = document.querySelector('[data-testid="tab-bar"]')
      if (bar) {
        const [r, g, b] = getComputedStyle(bar)
          .backgroundColor.match(/[\d.]+/g)!
          .map(Number)
        seen.push(r! + g! + b!)
      }
      requestAnimationFrame(note)
    }
    requestAnimationFrame(note)
  })
  await page.getByRole('tab', { name: 'Pasture' }).click()
  await expect(bar(page)).toHaveCSS('background-color', 'rgba(46, 71, 64, 0.95)', {
    timeout: 20_000,
  })
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen)
  expect(seen[0]).toBe(143 + 184 + 115)
  seen.slice(1).forEach((v, i) => expect(v).toBeLessThanOrEqual(seen[i]!))
})

test('the test panel is not in a release', () => {
  const dir = 'artifacts/web/_expo/static/js/web'
  const code = readdirSync(dir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(join(dir, f), 'utf8'))
    .join()
  expect(code).toContain('OFF TO TOWN') // the pasture is
  expect(code).not.toContain('TEST FARM')
  expect(code).not.toContain('Back to real time')
})

/** How light the middle of the screen is, 0 to 255. */
const brightness = async (page: Page) => {
  const png = await page.screenshot({ clip: { x: 20, y: 330, width: 200, height: 160 } })
  return page.evaluate(async (src) => {
    const img = new Image()
    img.src = `data:image/png;base64,${src}`
    await img.decode()
    const c = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
    c.imageSmoothingQuality = 'high'
    c.drawImage(img, 0, 0, 1, 1)
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data
    return (r! + g! + b!) / 3
  }, png.toString('base64'))
}
test('the moon and the stars stay behind the hills', async ({ page }) => {
  const now = at('2026-12-24T00:00:00Z')
  await signIn(page)
  await fakePasture(page, { rev: 1, state: grownFarm(now, { ch: 6 }), now })
  await open(page)
  await page.waitForTimeout(6000) // what Woolly says goes away
  const png = await page.screenshot({ clip: { x: 0, y: 175, width: 390, height: 60 } }) // hills and pines, above the fence
  const lightest = await page.evaluate(async (src) => {
    const img = new Image()
    img.src = `data:image/png;base64,${src}`
    await img.decode()
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!
    c.drawImage(img, 0, 0)
    const { data } = c.getImageData(0, 0, img.width, img.height)
    let most = 0
    for (let i = 0; i < data.length; i += 4)
      most = Math.max(most, Math.min(data[i]!, data[i + 1]!, data[i + 2]!))
    return most
  }, png.toString('base64'))
  expect(lightest).toBeLessThan(150)
})

// Each hour of the sky, in both places, before and right after the ride between them.
for (const [when, hour, least, most] of [
  ['first light', 5.7, 60, 200],
  ['day', 11, 140, 255],
  ['the gold hour', 18.3, 100, 220],
  ['evening', 20.8, 20, 150],
  ['late', 23, 10, 125],
] as const)
  test(`the ride between town and farm: ${when} in both places`, async ({ page }) => {
    const now = at('2026-12-23T00:00:00Z') + hour * 3600_000
    await signIn(page)
    await fakePasture(page, { rev: 1, state: grownFarm(now, { place: 'town', cam: 0 }), now })
    await open(page)
    await page.waitForTimeout(800)
    const lights = [await brightness(page)]
    for (const [key, there] of [
      ['Home', 'Town'],
      ['Town', 'Home'],
    ]) {
      await page.getByText(key, { exact: true }).click()
      await expect(page.getByText(there, { exact: true })).toBeVisible({ timeout: 15_000 })
      await page.waitForTimeout(800)
      lights.push(await brightness(page))
      await shot(page, `pasture-${key.toLowerCase()}-${String(hour).replace('.', '-')}`)
    }
    for (const light of lights) {
      expect(light).toBeGreaterThan(least)
      expect(light).toBeLessThan(most)
    }
  })

test('plays on without a connection and catches up', async ({ page }) => {
  await signIn(page)
  const db = await fakePasture(page, { rev: 1, state: grownFarm(NOON), now: NOON })
  await open(page)
  db.offline = true
  await tapPlace(page, 'Market box')
  const tried = page.waitForRequest(/pasture_commit/)
  await page.getByRole('button', { name: 'Put everything in' }).click()
  await expect(page.getByLabel(/^Wheat, .* 0 in hand, 9 in the box$/)).toBeVisible() // the game goes on
  await tried // and the send that failed did not take it back
  await page.waitForTimeout(1000)
  await expect(page.getByLabel(/^Wheat, .* 0 in hand, 9 in the box$/)).toBeVisible()
  db.offline = false
  await open(page) // a relaunch: the device copy goes up first
  await expect.poll(() => db.state?.box).toEqual({ wheat: 9 })
})
