// The Circle path end to end on the exported web build (the harness fakes the server at the network layer, with the
// same rules as the SQL): sign in, light the fire, pray, see the Circle quest and its crate on Quests, claim the
// crate, come back and find everything still there after a reload.
import { expect, test } from '@playwright/test'
import { signIn, pageErrors } from './support/signed-in'

test('opening the app lights your fire, then pray, finish the Circle quest, claim the crate, and it all survives a reload', async ({
  page,
}) => {
  await signIn(page, { circle: { lit: [1, 2, 3] } }) // Rachel, Gideon and Naomi have lit; you have not
  // The user already finished "Read Luke 2" today, so the Circle quest makes two and opens the first crate.
  await page.addInitScript(() => {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    if (!localStorage.getItem('quests:v1:00000000-0000-4000-8000-000000000001'))
      localStorage.setItem(
        'quests:v1:00000000-0000-4000-8000-000000000001',
        JSON.stringify({
          v: 1,
          day,
          week: '',
          done: ['read-luke-2'],
          claimed: [],
          pending: [],
          readDays: [],
          prayers: 0,
          fireNights: [],
          seasonSeen: false,
        }),
      )
  })

  // Circle: opening the app lit your fire (the first foreground of the day), so it is 4 of 6 and you are awake.
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByText('4 of 6 shepherds have lit it')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('chip-text')).toHaveText('Day 12 together')
  await expect(page.getByRole('button', { name: 'You, lit the fire' })).toBeVisible()

  // Pray: the button turns to its done state with the seeds, and the count goes up.
  await expect(page.getByText('Rachel · 3 prayed')).toBeVisible()
  await page.getByRole('button', { name: 'I prayed for Rachel' }).click()
  await expect(page.getByRole('button', { name: 'Prayed for Rachel' })).toContainText('Prayed  +5')
  await expect(page.getByText('Rachel · 4 prayed')).toBeVisible()
  await expect(page.getByTestId('toast')).toContainText('Rachel will see you prayed')
  await page.screenshot({ path: 'artifacts/circle/e2e-circle-after-pray.png' })

  // Cheer, once.
  await page.getByRole('button', { name: 'Cheer Gideon' }).click()
  await expect(page.getByRole('button', { name: 'Cheered Gideon' })).toBeVisible()
  await expect(page.getByText('Gideon · 6 cheers')).toBeVisible()

  // Quests: the Circle quest is done (the fifth quest), two of five finished, and crate 1 is ready.
  await page.goto('/quests', { waitUntil: 'networkidle' })
  await expect(page.getByLabel(/Pray for Rachel’s exam, .*, done/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('hero-message')).toContainText('2 more quests')
  await expect(page.getByLabel('Crate, 10 seeds, ready to open')).toBeVisible()
  await page.getByLabel('Crate, 10 seeds, ready to open').click()
  await expect(page.getByLabel('Crate, 10 seeds, opened')).toBeVisible()
  await page.screenshot({ path: 'artifacts/circle/e2e-quests-after-circle.png' })

  // Back to Circle after a full reload: your fire is still lit, the prayed request stays on the wall as prayed, and the
  // Circle quest is still done on Quests.
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByText('4 of 6 shepherds have lit it')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'You, lit the fire' })).toBeVisible()
  await expect(page.getByText('Wisdom for a hard conversation with my sister.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Prayed for Rachel' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cheered Gideon' })).toBeVisible()
  await page.goto('/quests', { waitUntil: 'networkidle' })
  await expect(page.getByLabel(/Pray for Rachel’s exam, .*, done/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Crate, 10 seeds, opened')).toBeVisible()

  expect(pageErrors.get(page) ?? []).toEqual([])
})

for (const [width, height] of [
  [375, 667],
  [393, 852],
]) {
  test(`add a prayer request from the wall at ${width}x${height}`, async ({ page }) => {
    await signIn(page, { circle: { lit: [1, 2, 3] } })
    await page.setViewportSize({ width, height })
    await page.goto('/circle', { waitUntil: 'networkidle' })
    const shot = (name: string) =>
      page.screenshot({ path: `artifacts/circle/06-${name}-${width}x${height}.png` })
    await page.getByRole('button', { name: 'Add a prayer request' }).click()
    await page.getByTestId('post-input').fill('A quiet week for my family.')
    await shot('sheet')
    await page.getByRole('button', { name: 'Share with your circle' }).click()
    await expect(page.getByTestId('post-sheet')).toHaveCount(0)
    await expect(page.getByText('A quiet week for my family.')).toBeVisible()
    await expect(page.getByText('You · 0 prayed')).toBeVisible()
    await shot('wall')
    expect(pageErrors.get(page) ?? []).toEqual([])
  })
}

for (let size = 1; size <= 6; size++) {
  test(`a circle of ${size} sits around the fire`, async ({ page }) => {
    await signIn(page, { circle: { size, lit: Array.from({ length: size }, (_, i) => i) } })
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/circle', { waitUntil: 'networkidle' })
    await expect(page.getByText('Bonfire night')).toBeVisible({ timeout: 20_000 })
    await page.screenshot({ path: `artifacts/circle/06-seats-${size}.png` })
    expect(pageErrors.get(page) ?? []).toEqual([])
  })
}

test('your fire, lit for you on open, is the sixth and makes a bonfire night', async ({ page }) => {
  await signIn(page, { circle: { lit: [1, 2, 3, 4, 5] } }) // everyone but you
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByText('Bonfire night')).toBeVisible()
  await expect(page.getByText('Everyone is here. Bonfire!')).toBeVisible()
  expect(pageErrors.get(page) ?? []).toEqual([])
})

test('a nudge goes to a sleeper, locks that avatar for the day, and lights nobody', async ({
  page,
}) => {
  await signIn(page, { circle: { lit: [0, 1, 2, 3] } })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Lydia, asleep. Send a nudge' }).click()
  await expect(page.getByTestId('toast')).toContainText('Nudge sent to Lydia')
  await expect(page.getByRole('button', { name: 'Lydia, nudge sent' })).toBeVisible()
  await expect(page.getByTestId('member-5-name')).toHaveText('Nudge sent')
  // the lock is the server's, so it survives a reload
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.getByRole('button', { name: 'Lydia, nudge sent' })).toBeVisible({
    timeout: 20_000,
  })
  await expect(page.getByText('4 of 6 shepherds have lit it')).toBeVisible()
  await page.getByRole('button', { name: 'Gideon, lit the fire' }).click()
  await expect(page.getByTestId('toast')).toContainText('Gideon lit the fire')
  expect(pageErrors.get(page) ?? []).toEqual([])
})

test('a server without the Circle functions keeps the scene, says so, and Try again recovers', async ({
  page,
}) => {
  // 3 = the first load plus react-query's two retries, so the error card shows; the retry tap then gets the circle.
  await signIn(page, { circle: { lit: [1, 2, 3], tonightFails: 3 } })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('circle-error')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Your circle isn’t loading')).toBeVisible()
  await expect(page.getByTestId('chip-text')).toHaveText(/^Day\s+together$/) // the dusk scene stays, with no made-up number
  await expect(page.getByText('Something went wrong')).toHaveCount(0)
  await page.screenshot({ path: 'artifacts/circle/e2e-circle-error.png' })

  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('4 of 6 shepherds have lit it')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('circle-error')).toHaveCount(0)
  expect(pageErrors.get(page) ?? []).toEqual([])
})
