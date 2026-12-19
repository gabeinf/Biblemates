// The Circle path end to end on the exported web build (the harness fakes the server at the network layer, with the
// same rules as the SQL): sign in, light the fire, pray, see the Circle quest and its crate on Quests, claim the
// crate, come back and find everything still there after a reload.
import { expect, test } from '@playwright/test'
import { signIn, pageErrors } from './support/signed-in'

test('light the fire, pray, finish the Circle quest, claim the crate, and it all survives a reload', async ({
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

  // Circle: 3 of 6, you asleep.
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByText('3 of 6 shepherds have lit it')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('chip-text')).toHaveText('Day 12 together')
  await expect(page.getByRole('button', { name: 'You, asleep. Light the fire' })).toBeVisible()

  // Light the fire: you light, the card counts 4, the toast names the time.
  await page.getByRole('button', { name: 'You, asleep. Light the fire' }).click()
  await expect(page.getByText('4 of 6 shepherds have lit it')).toBeVisible()
  await expect(page.getByTestId('toast')).toContainText('You lit the fire at')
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

  // Back to Circle after a full reload: your fire is still lit, the prayed request is gone from the wall, and the
  // Circle quest is still done on Quests.
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByText('4 of 6 shepherds have lit it')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'You, lit the fire' })).toBeVisible()
  await expect(page.getByText('Wisdom for a hard conversation with my sister.')).toBeVisible() // the next open request
  await expect(page.getByText('Pray for my exam on Friday')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Cheered Gideon' })).toBeVisible()
  await page.goto('/quests', { waitUntil: 'networkidle' })
  await expect(page.getByLabel(/Pray for Rachel’s exam, .*, done/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Crate, 10 seeds, opened')).toBeVisible()

  expect(pageErrors.get(page) ?? []).toEqual([])
})

test('the sixth fire makes a bonfire night', async ({ page }) => {
  await signIn(page, { circle: { lit: [1, 2, 3, 4, 5] } }) // everyone but you
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await expect(page.getByText('5 of 6 shepherds have lit it')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'You, asleep. Light the fire' }).click()
  await expect(page.getByText('Bonfire night')).toBeVisible()
  await expect(page.getByText('Everyone is here. Bonfire!')).toBeVisible()
  expect(pageErrors.get(page) ?? []).toEqual([])
})

test('a bleat goes to a sleeper and lights nobody', async ({ page }) => {
  await signIn(page, { circle: { lit: [0, 1, 2, 3] } })
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Lydia, asleep. Send a bleat' }).click()
  await expect(page.getByTestId('toast')).toContainText('Bleat sent to Lydia')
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
  await expect(page.getByTestId('chip-text')).toHaveText('Day 1 together') // the dusk scene stays
  await expect(page.getByText('Something went wrong')).toHaveCount(0)
  await page.screenshot({ path: 'artifacts/circle/e2e-circle-error.png' })

  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('3 of 6 shepherds have lit it')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('circle-error')).toHaveCount(0)
  expect(pageErrors.get(page) ?? []).toEqual([])
})
