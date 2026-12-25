// Tabitha's clothes shop end to end on the web export: the gift, a purchase, the closet, and a server that is away, behind or
// has no shop. The sheep on the web is a still picture, so what it wears is read from its label and from what is saved.
import { expect, test, type Page } from '@playwright/test'
import { at, fakePasture, grownFarm } from './support/pasture-backend'
import { pageErrors, signIn } from './support/signed-in'

const NOON = at('2026-12-23T11:00:00Z')
const SHOP = 'Tabitha’s clothes shop'
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
/** Screens stay mounted (inert) behind the one in front. */
const front = (page: Page) => page.locator(':not([inert] *)')
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).and(front(page))
const open = async (page: Page) => {
  await page.goto('/pasture', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('pasture-world')).toBeVisible({ timeout: 20_000 })
}
/** A real tap on her door. */
const enter = async (page: Page) => {
  const b = (await button(page, SHOP).boundingBox())!
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.7)
  await expect(page.getByRole('heading', { name: 'CLOTHES', exact: true })).toBeVisible()
  await page.waitForTimeout(500)
}
const worn = (page: Page) =>
  page.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('sheep-look:v1') ?? '{}') as { look?: { hat: string } }).look
        ?.hat,
  )
/** Signed in, in town, with these clothes. */
const inTown = async (page: Page, clothes: string[] | undefined, more = {}) => {
  const me = await signIn(page, { clothes })
  const db = await fakePasture(page, {
    rev: 1,
    state: grownFarm(NOON, { place: 'town', cam: 0, coins: 1000, ...more }),
    now: NOON,
    clothes: me.clothes,
  })
  return { me, db }
}

test.beforeEach(() => test.setTimeout(60_000)) // software-rendered Skia is slow on CI
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const name = `${size.width}x${size.height}`
  test(`one on the house, one for coins, and the closet knows, at ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    const { me, db } = await inTown(page, ['wool:cream:first'])
    await open(page)
    await shot(page, `clothes-town-${name}`)
    await enter(page)
    await expect(page.getByText('Pick one, it’s on the house.')).toBeVisible()
    await shot(page, `clothes-gift-${name}`)
    // two rows of the shelf are on the screen
    const first = (await button(page, 'Try on: Beanie').boundingBox())!
    expect(first.y + first.height).toBeLessThan(size.height)

    await button(page, 'Try on: Beanie').click()
    await expect(page.getByText('Only trying it on.')).toBeVisible()
    await button(page, 'Take Beanie, on the house').dblclick()
    await expect(button(page, 'Wear it now')).toBeVisible()
    await shot(page, `clothes-mine-${name}`)
    await button(page, 'Wear it now').click()
    expect(await worn(page)).toBe('beanie')
    // the farm first, then the look: the server never sees a hat it has not sold
    await expect.poll(() => me.look?.hat).toBe('beanie')
    expect(db.events).toEqual([expect.objectContaining({ t: 'wear', k: 'hat:beanie', c: 0 })])

    await button(page, 'Buy Straw hat, 600 coins').click()
    await button(page, 'Keep it in the closet').click()
    await expect.poll(() => db.coins).toBe(400)
    expect(await worn(page)).toBe('beanie')
    await button(page, 'A hat. Opens in chapter 4').click()
    await expect(page.getByText(/It opens in chapter 4\.$/)).toBeVisible()
    await button(page, 'Wool').click()
    await shot(page, `clothes-wool-${name}`)
    await button(page, 'Close').click()
    expect(db.refused).toEqual([])

    // the closet by itself: the town has the farm
    await page.getByRole('tab', { name: 'Today' }).click()
    await button(page, 'Closet').click()
    await expect(button(page, 'Save')).toBeVisible({ timeout: 20_000 })
    await page.getByRole('tab', { name: 'Hats', exact: true }).click()
    await button(page, 'Straw').click()
    await shot(page, `clothes-closet-${name}`)
    await button(page, 'Crown, locked, 10,000 coins').click()
    await expect(page.getByRole('heading', { name: 'Tabitha has the gold crown.' })).toBeVisible()
    await page.waitForTimeout(400)
    await shot(page, `clothes-locked-${name}`)
    await button(page, 'OK').click()
    await button(page, 'Save').click()
    expect(await worn(page)).toBe('straw')
    await expect.poll(() => me.look?.hat).toBe('straw')
  })
}

test('from the closet at home onto the cart', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await inTown(page, ['wool:cream:first'], { place: 'farm' })
  await page.goto('/today', { waitUntil: 'networkidle' })
  await button(page, 'Closet').click()
  await expect(button(page, 'Save')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Tabitha has a gift waiting!')).toBeVisible()
  await shot(page, 'clothes-closet-gift-375x667')
  await page.getByRole('tab', { name: 'Neck', exact: true }).click()
  await button(page, 'Bow, locked, 180 coins').click()
  await page.waitForTimeout(400)
  await shot(page, 'clothes-ride-375x667')
  await button(page, 'Ride to town').click()
  await expect(button(page, SHOP)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('tab-bar')).not.toHaveCSS('pointer-events', 'none')
})

test('what was free before comes off, once, and nobody sells the halo', async ({ page }) => {
  const { me } = await inTown(page, ['wool:cream:first'])
  await page.addInitScript(() => {
    if (localStorage.getItem('sheep-look:v1')) return
    const look = { name: 'Pip', wool: 'cream', hat: 'crown', neck: 'bell', ring: 'iris' }
    localStorage.setItem(
      'sheep-look:v1',
      JSON.stringify({ look, dirty: false, owner: '00000000-0000-4000-8000-000000000001' }),
    )
  })
  await page.goto('/sheep-creator', { waitUntil: 'networkidle' })
  await expect.poll(() => worn(page)).toBe('none')
  await expect(page.getByLabel('Pip. Tap to say hi')).toBeVisible()
  await page.getByRole('tab', { name: 'Hats', exact: true }).click()
  await button(page, 'Halo, locked').click()
  await expect(page.getByRole('heading', { name: 'Nobody sells the halo.' })).toBeVisible()
  expect(me.look).toBeNull() // the server has done it already
})

test('bought and put on without a connection, paid and saved once with one', async ({ page }) => {
  const { me, db } = await inTown(page, ['wool:cream:first', 'neck:bow:gift'])
  await open(page)
  await enter(page)
  db.offline = true
  await button(page, 'Buy Straw hat, 600 coins').click()
  await button(page, 'Wear it now').click()
  await page.waitForTimeout(1500)
  expect(await worn(page)).toBe('straw')
  expect(me.look).toBeNull() // it waits for the farm
  db.offline = false
  await open(page) // a relaunch
  await expect.poll(() => db.events).toHaveLength(1)
  await expect.poll(() => me.look?.hat).toBe('straw')
  expect(await worn(page)).toBe('straw')
  expect(db).toMatchObject({ coins: 400, refused: [] })
})

test('the other phone was first: the gift is not given twice, and it is said', async ({ page }) => {
  const { me, db } = await inTown(page, ['wool:cream:first'])
  await open(page)
  await enter(page)
  me.clothes!.push({ kind: 'neck', id: 'bow', source: 'gift' })
  db.rev++
  await button(page, 'Take Beanie, on the house').click()
  await button(page, 'Wear it now').click()
  await expect(page.getByText('That did not go through. Tabitha still has it.')).toBeVisible()
  expect(await worn(page)).toBe('none')
  expect(db.events).toEqual([])
  await enter(page) // and can be tried again
  await expect(button(page, 'Buy Beanie, 160 coins')).toBeVisible()
})

test('no shop before the server has one', async ({ page }) => {
  await inTown(page, undefined)
  await open(page)
  await expect(button(page, 'Noa’s workshop')).toBeAttached()
  await expect(button(page, SHOP)).toHaveCount(0)
  await shot(page, 'clothes-no-shop')
})
