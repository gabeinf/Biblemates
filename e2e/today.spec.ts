// The Today tab end to end on the web export with the fake backend: check a goal, pick a weather, relaunch,
// finish the rest, then confirm the seeds in the ledger. Reduced motion is on (playwright.config.ts), so the
// marker and the pulse are at rest when we read them.
import { expect, test, type Page } from '@playwright/test'
import { pageErrors, signIn } from './support/signed-in'
import { finishGoal } from './support/sessions'

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/${name}.png`, animations: 'disabled' })
const goal = (page: Page, title: RegExp) => page.getByRole('button', { name: title })
const done = (page: Page, title: RegExp) => goal(page, new RegExp(`${title.source}.*, done$`))

test('Today: check goals, pick a weather, relaunch, finish the day and see the seeds', async ({
  page,
}) => {
  const backend = await signIn(page)
  await page.goto('/today', { waitUntil: 'networkidle' })

  // First state: nothing done.
  await expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('period').filter({ hasText: 'Good morning' })).toBeVisible()
  await expect(page.getByText('Read, pray, love. Three small steps today.')).toBeVisible()
  await expect(page.getByText('3 goals left for today!')).toBeVisible()
  await expect(goal(page, /Read John 3/)).toBeVisible() // today's study reading, from real data
  await shot(page, 'today-0of3')

  // Finish the first goal in its session: marker label, message and count move; the server records it once.
  await finishGoal(page, 'read')
  await expect(page.getByTestId('period').filter({ hasText: 'Midday' })).toBeVisible()
  await expect(page.getByText('Morning Word is in. He goes ahead of you.')).toBeVisible()
  await expect(page.getByText('2 goals left for today!')).toBeVisible()
  await expect(done(page, /Read John 3/)).toBeVisible()
  await expect.poll(() => [...backend.goals]).toHaveLength(1)
  await goal(page, /Read John 3/).click() // a done goal only cheers: it never reopens its session
  await page.waitForTimeout(300)
  await expect(page.getByTestId('session-screen')).toHaveCount(0)
  expect(backend.rpcs.filter((r) => r === 'complete_daily_goal')).toHaveLength(1)
  expect(backend.sessions.rpcs.filter((r) => r === 'complete_guided_session')).toHaveLength(1)

  // Pick a weather: its message replaces the path message.
  await page.getByRole('radio', { name: 'Rainy' }).click()
  await expect(page.getByText('Even in the rain, he restores my soul.')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Rainy' })).toBeChecked()
  await expect.poll(() => [...backend.weather.values()]).toEqual([3])
  await shot(page, 'today-1of3-rainy')

  // Relaunch: the goal and the weather are both still there.
  await page.reload({ waitUntil: 'networkidle' })
  await expect(page.getByText('Today’s Path')).toBeVisible({ timeout: 15_000 })
  await expect(done(page, /Read John 3/)).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Rainy' })).toBeChecked()
  await expect(page.getByTestId('period').filter({ hasText: 'Midday' })).toBeVisible()
  await expect(page.getByText('2 goals left for today!')).toBeVisible()

  // Finish the day.
  await finishGoal(page, 'pray')
  await expect(page.getByText('1 goal left for today!')).toBeVisible()
  await expect(page.getByTestId('period').filter({ hasText: 'Afternoon' })).toBeVisible()
  await finishGoal(page, 'love')
  await expect(page.getByText('All done for today!')).toBeVisible()
  await expect(page.getByTestId('period').filter({ hasText: 'Evening rest' })).toBeVisible()
  await expect(page.getByText('You reached the evening. A star is waiting for you.')).toBeVisible()
  await expect.poll(() => [...backend.goals]).toHaveLength(3)
  await shot(page, 'today-3of3')

  // The seeds went to the single ledger: 10 for the day, 5 per goal and 15 for the chapter the Read session finished
  // (the same 15 the Study reader pays for "Done reading"), on the Seeds screen...
  await page.goto('/seeds', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('40 seeds')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Finished a daily goal').first()).toBeVisible()
  // ...and Quests (which pays crates from the same ledger) still opens next to it.
  await page.goto('/quests', { waitUntil: 'networkidle' })
  await expect(page.getByText('Today’s Harvest')).toBeVisible({ timeout: 15_000 })
  expect(pageErrors.get(page)).toEqual([])
})

test('Today: goals finished offline are kept and sent once the server is back', async ({
  page,
}) => {
  const backend = await signIn(page)
  let down = true
  await page.route('**/rest/v1/rpc/complete_daily_goal', (route, request) =>
    down ? route.abort('connectionrefused') : route.fallback(),
  )
  await page.route('**/rest/v1/rpc/complete_guided_session', (route) =>
    down ? route.abort('connectionrefused') : route.fallback(),
  )
  await page.goto('/today', { waitUntil: 'networkidle' })
  await finishGoal(page, 'pray')
  await expect(done(page, /Pray for a friend/)).toBeVisible() // optimistic: shown done while unsent
  await page.waitForTimeout(500)
  expect(backend.goals.size).toBe(0)
  expect(backend.sessions.done.size).toBe(0)
  down = false
  await page.reload({ waitUntil: 'networkidle' }) // relaunch: the unsent goal is still done and still queued
  await expect(done(page, /Pray for a friend/)).toBeVisible()
  await expect.poll(() => [...backend.goals], { timeout: 15_000 }).toHaveLength(1)
  await expect.poll(() => [...backend.sessions.done], { timeout: 15_000 }).toHaveLength(1)
  expect(backend.sessions.seeds).toEqual([]) // a goal session pays through the goal, once
})
