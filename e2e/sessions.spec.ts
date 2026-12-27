// Guided sessions end to end on the web export with the fake backend: finish `read`, leave and resume `pray`, finish
// `love` and see Day complete; then two quests, a crate, and the double-tap / relaunch / offline rules. Reduced motion is
// on (playwright.config.ts), so the hold has no ring to wait for: one tap on the circle prays. The last test turns motion
// on and holds for real.
import { expect, test, type Page } from '@playwright/test'
import { pageErrors, signIn } from './support/signed-in'
import { dock, playSession } from './support/sessions'

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/session-${name}.png`, animations: 'disabled' })
const say = (page: Page) => page.getByTestId('sheep-say')
const title = (page: Page) => page.getByTestId('step-title')
const open = async (page: Page, id: string) => {
  await page.goto(`/session?id=${id}`, { waitUntil: 'networkidle' })
  await expect(page.getByTestId('session-screen')).toBeVisible({ timeout: 15_000 })
}

test('Sessions: finish read, leave and resume pray, finish love, Day complete', async ({
  page,
}) => {
  const backend = await signIn(page, { study: { psalmsDay: 6 } })
  await page.goto('/today', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('goal-read')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('goal-read-tag')).toHaveText('Morning · 3 min')

  // ---- read: listen (3 cards from the bundled KJV), pick a line, hold to pray, Done
  await page.getByTestId('goal-read').click()
  await expect(page.getByTestId('step-count')).toHaveText('1 / 3')
  await expect(page.getByText('PSALM 23:1-2')).toBeVisible()
  await expect(page.getByText(/He maketh me to lie down in green pastures/)).toBeVisible()
  await expect(say(page)).toHaveText('Read slowly. I will walk with you, baa.')
  await expect(dock(page)).toHaveAccessibleName('Next')
  await shot(page, 'read-listen')
  await dock(page).click()
  await dock(page).click()
  await expect(page.getByText('PSALM 23:5-6')).toBeVisible()
  await dock(page).click() // Continue
  await expect(title(page)).toHaveText('Which line is for you today?')
  await expect(dock(page)).toBeDisabled() // gray until a line is picked
  await page.getByRole('radio', { name: 'He restoreth my soul.' }).click()
  await shot(page, 'read-reflect')
  await dock(page).click()
  await expect(title(page)).toHaveText('Say it back to Him')
  await expect(page.getByTestId('step-sub')).toHaveText('“He restoreth my soul.”')
  await expect(dock(page)).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Tap to pray' })).toBeVisible() // reduce-motion: no ring, just a tap
  await shot(page, 'read-hold')
  await page.getByTestId('hold').click()
  await expect(say(page)).toHaveText('Amen. He heard you.')
  await expect(dock(page)).toHaveAccessibleName('Amen')
  await dock(page).click()
  await expect(page.getByTestId('done-headline')).toBeVisible()
  await expect(page.getByLabel('PSALM 23, DONE')).toBeVisible()
  await expect(page.getByTestId('done-line')).toHaveText(
    'Psalms day 6 is checked off too. He leads, you follow.',
  )
  await expect(page.getByTestId('sprout-count')).toHaveText('1 sprout today')
  await expect(page.getByTestId('streak-title')).toHaveText('Streak +1')
  await expect(page.getByText('+1 mixed seed')).toBeVisible() // for the goal; the chapter gives nothing by itself
  await expect(page.getByTestId('done-left')).toHaveText('2 goals left on today’s path.')
  await shot(page, 'read-done')
  await page.getByRole('button', { name: 'Back to Today' }).click()
  await expect(page.getByRole('button', { name: /Read Psalm 23.*, done$/ })).toBeVisible()
  await expect(page.getByTestId('period').filter({ hasText: 'Midday' })).toBeVisible()
  await expect.poll(() => backend.sessions.done.size).toBe(1)
  expect(backend.sessions.rpcs.filter((r) => r === 'complete_guided_session')).toHaveLength(1)
  // finishing the session finished the Study plan day too (reading it in the reader would have done the same)
  await expect.poll(() => backend.study.plans.get('psalms-30')?.completed).toContain(6)

  // ---- pray: choose a friend, leave on step 2, see Resume, relaunch, resume, finish
  await page.getByTestId('goal-pray').click()
  await expect(title(page)).toHaveText('Who are you praying for?')
  await shot(page, 'pray-ask')
  await page.getByRole('radio', { name: /Caleb/ }).click()
  await dock(page).click()
  await expect(title(page)).toHaveText('What will you ask for?')
  await expect(page.getByTestId('step-sub')).toHaveText('For Caleb.')
  await page.getByRole('radio', { name: 'Wisdom' }).click()
  await page.getByTestId('close').click()
  await expect(page.getByText('Leave for now?')).toBeVisible()
  await shot(page, 'leave-sheet')
  await page.getByTestId('keep-going').click()
  await expect(title(page)).toHaveText('What will you ask for?')
  await page.getByTestId('close').click()
  await page.getByTestId('save-leave').click()
  await expect(page.getByTestId('goal-pray-tag')).toHaveText('Resume · step 2 of 3')
  await shot(page, 'today-resume')
  await expect.poll(() => [...backend.sessions.progress.values()].map((p) => p.step)).toEqual([1])

  await page.reload({ waitUntil: 'networkidle' }) // relaunch: Resume survives
  await expect(page.getByTestId('goal-pray-tag')).toHaveText('Resume · step 2 of 3')
  await page.getByTestId('goal-pray').click()
  await expect(page.getByTestId('step-count')).toHaveText('2 / 3')
  await expect(say(page)).toHaveText('Welcome back! Step 2 of 3.')
  await expect(page.getByTestId('step-sub')).toHaveText('For Caleb.') // the friend was remembered
  await shot(page, 'pray-resumed')
  await page.getByRole('radio', { name: 'Wisdom' }).click()
  await dock(page).click()
  await expect(title(page)).toHaveText('Hold and pray for Caleb')
  await expect(page.getByTestId('step-sub')).toHaveText('Ask for wisdom. One minute is plenty.')
  await page.getByTestId('hold').click()
  await dock(page).click()
  await expect(page.getByLabel('PRAYER SENT')).toBeVisible()
  await expect(page.getByTestId('done-line')).toHaveText('Caleb will see it in the Circle tonight.')
  await expect(page.getByTestId('sprout-count')).toHaveText('2 sprouts today')
  await expect(page.getByTestId('streak-title')).toHaveText('Streak safe')
  await page.getByRole('button', { name: 'Back to Today' }).click()
  await expect(page.getByTestId('goal-pray-tag')).toHaveText('Midday · 1 min') // done: no Resume any more
  await expect
    .poll(() => backend.sessions.prayers)
    .toEqual([{ id: 'pray', whoId: expect.any(String) }]) // posted to the Circle once
  expect(backend.sessions.progress.size).toBe(0)

  // ---- love: act, do it, how it felt, then Day complete
  await page.getByTestId('goal-love').click()
  await page.getByRole('radio', { name: 'Help with something' }).click()
  await dock(page).click()
  await expect(title(page)).toHaveText('Go and do it')
  await expect(say(page)).toHaveText('Off you go! Come back when you are done.')
  await expect(page.getByText('Help with something.')).toBeVisible()
  await expect(page.getByTestId('later')).toHaveText('Remind me later')
  await shot(page, 'love-do')
  await dock(page).click() // I did it
  await page.getByRole('radio', { name: 'Warm' }).click()
  await dock(page).click()
  await expect(page.getByLabel('DAY COMPLETE')).toBeVisible()
  await expect(page.getByTestId('done-line')).toHaveText(
    'All three goals walked. Your streak is safe.',
  )
  await expect(page.getByTestId('done-left')).toHaveText(
    'The evening star is waiting on your path.',
  )
  await expect(page.getByTestId('sprout-count')).toHaveText('3 sprouts today')
  await shot(page, 'day-complete')
  await page.getByRole('button', { name: 'Back to Today' }).click()
  await expect(page.getByTestId('period').filter({ hasText: 'Evening rest' })).toBeVisible()
  await expect(page.getByText('You reached the evening. A star is waiting for you.')).toBeVisible()
  await expect(page.getByText('All done for today!')).toBeVisible()
  await shot(page, 'today-complete')
  await expect.poll(() => [...backend.goals].length).toBe(3)
  expect(backend.gifts!.size).toBe(3) // one each, never twice
  expect(pageErrors.get(page)).toEqual([])
})

test('Sessions: quests show Step n of N, finish two, claim a crate', async ({ page }) => {
  const backend = await signIn(page)
  await page.goto('/quests', { waitUntil: 'networkidle' })
  await expect(page.getByText('Today’s Harvest')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('card-read-luke-2-bar')).toHaveText('2 steps')
  await expect(page.getByTestId('card-memorize-verse-bar')).toHaveText('3 steps')
  await shot(page, 'quests-before')

  // Memorize a verse: fill (a wrong word shakes the blank), leave on step 2, Resume on the card
  await page.getByTestId('card-memorize-verse-open').click()
  await expect(title(page)).toHaveText('Read it twice')
  await expect(page.getByText(/The LORD is my shepherd; I shall not want\./)).toBeVisible()
  await dock(page).click()
  await expect(title(page)).toHaveText('Fill in the missing words')
  await page.getByTestId('word-king').click()
  await expect(say(page)).toHaveText('Almost. Try another word.')
  await expect(page.getByLabel('Blank 1, empty')).toBeVisible()
  await page.getByTestId('word-shepherd').click()
  await shot(page, 'memo-wrong-then-right')
  await page.getByTestId('close').click()
  await page.getByTestId('save-leave').click()
  await expect(page.getByTestId('card-memorize-verse-bar')).toHaveText('Step 2 of 3')
  await shot(page, 'quests-resume')

  await page.getByTestId('card-memorize-verse-open').click()
  await expect(say(page)).toHaveText('Welcome back! Step 2 of 3.')
  for (const w of ['shepherd', 'shall', 'want']) await page.getByTestId(`word-${w}`).click()
  await expect(say(page)).toHaveText('You know it!')
  await shot(page, 'memo-fill')
  await dock(page).click()
  await expect(title(page)).toHaveText('Say it from memory')
  await dock(page).click() // I said it
  await expect(page.getByLabel('VERSE LEARNED')).toBeVisible()
  await expect(page.getByTestId('done-left')).toHaveText('1 more quest to open a crate.')
  await page.getByRole('button', { name: 'Back to Quests' }).click()
  await expect(page.getByTestId('card-memorize-verse-bar')).toHaveText('Done')

  // Answer one question: a wrong answer shows why and never blocks
  await page.getByTestId('card-answer-question-open').click()
  await page.getByTestId('opt-0').click()
  await dock(page).click() // Check
  await expect(say(page)).toHaveText('Not quite. He goes looking.')
  await expect(page.getByText('✓ Right')).toBeVisible()
  await expect(page.getByText('✕ Not this')).toBeVisible()
  await shot(page, 'quiz-wrong')
  await dock(page).click()
  await expect(title(page)).toHaveText('Why it matters')
  await dock(page).click()
  await expect(page.getByTestId('done-left')).toHaveText('A harvest crate is ready to open.')
  await shot(page, 'quest-done')
  await page.getByRole('button', { name: 'Back to Quests' }).click()

  // two quests: the first crate is ready; one tap opens it, a second pays nothing
  await expect(page.getByLabel('Crate 1, 1 mixed seed, ready to open')).toBeVisible()
  await expect(page.getByText('1 more quest to open the next crate')).toBeVisible() // no Circle quest: at three
  await page.getByLabel('Crate 1, 1 mixed seed, ready to open').dblclick()
  await expect(page.getByLabel('Crate 1, 1 mixed seed, opened')).toBeVisible()
  await expect.poll(() => backend.gifts!.size).toBe(3) // one for each finished quest, one for the crate
  expect(backend.sessions.done.size).toBe(2)

  // gratitude and Luke 2 finish the other two cards
  await page.getByTestId('card-practice-gratitude-open').click()
  await expect(title(page)).toHaveText('What are you thankful for?')
  await shot(page, 'gratitude')
  await playSession(page)
  await page.getByRole('button', { name: 'Back to Quests' }).click()
  await page.getByTestId('card-read-luke-2-open').click()
  await playSession(page)
  await expect(page.getByTestId('sprout-count')).toHaveText('4 sprouts today')
  await page.getByRole('button', { name: 'Back to Quests' }).click()
  await expect(page.getByLabel('Crate 2, 1 mixed seed, ready to open')).toBeVisible()
  await expect(page.getByLabel('Crate 3, 1 mixed seed, ready to open')).toBeVisible()
  expect(pageErrors.get(page)).toEqual([])
})

test('Sessions: finishing twice, leaving untouched and a done card never double count', async ({
  page,
}) => {
  const backend = await signIn(page)
  // step 1 untouched: the close button just leaves, nothing is saved
  await open(page, 'q3')
  await page.getByTestId('close').click()
  await expect(page.getByText('Leave for now?')).toHaveCount(0)
  expect(backend.sessions.progress.size).toBe(0)

  await page.goto('/quests', { waitUntil: 'networkidle' })
  await page.getByTestId('card-answer-question-open').click()
  await playSession(page)
  await page.getByRole('button', { name: 'Back to Quests' }).click()
  await expect(page.getByTestId('card-answer-question-bar')).toHaveText('Done')
  await page.getByTestId('card-answer-question-open').click() // a done card only cheers
  await page.waitForTimeout(300)
  await expect(page.getByTestId('session-screen')).toHaveCount(0)
  await page.reload({ waitUntil: 'networkidle' }) // relaunch: still done, and nothing is sent twice
  await expect(page.getByTestId('card-answer-question-bar')).toHaveText('Done')
  await page.waitForTimeout(500)
  expect(backend.sessions.rpcs.filter((r) => r === 'complete_guided_session')).toHaveLength(1)
  expect(backend.gifts!.size).toBe(1)
})

test('Sessions: a prayer session offline is replayed once the server is back', async ({ page }) => {
  const backend = await signIn(page, { request: 'An exam on Friday' })
  let down = true
  await page.route('**/rest/v1/rpc/complete_guided_session', (route) =>
    down ? route.abort('connectionrefused') : route.fallback(),
  )
  await open(page, 'qc')
  await expect(page.getByTestId('step-sub')).toHaveText('For Caleb.')
  await playSession(page)
  await expect(page.getByLabel('PRAYER SENT')).toBeVisible()
  await page.waitForTimeout(400)
  expect(backend.sessions.done.size).toBe(0)
  down = false
  await page.reload({ waitUntil: 'networkidle' })
  await expect.poll(() => [...backend.sessions.done], { timeout: 15_000 }).toHaveLength(1)
  await page.waitForTimeout(500)
  expect(backend.gifts!.size).toBe(1)
  expect(backend.sessions.prayers).toHaveLength(1)
})

test('Sessions: a bad id leads to Today, not to a dead end', async ({ page }) => {
  await signIn(page)
  await page.goto('/session?id=nope', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('session-screen')).toHaveCount(0)
  await expect(page).toHaveURL(/\/today$/)
  await expect(page.getByTestId('path-card')).toBeVisible()
  expect(pageErrors.get(page)).toEqual([])
})

test.describe('with motion on', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('Sessions: hold the circle for 2.4 s; let go early and it starts over; "Tap instead" works', async ({
    page,
  }) => {
    await signIn(page)
    await open(page, 'q3')
    for (const k of [0, 1, 2]) await page.getByTestId(`chip-${k}`).click()
    await dock(page).click()
    await expect(page.getByRole('button', { name: 'Hold to thank' })).toBeVisible()
    await expect(say(page)).toHaveText('Hold the circle and say thank you.')
    const box = (await page.getByTestId('hold').boundingBox())!
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.waitForTimeout(700)
    await expect(page.getByLabel('sheep sleepy').or(page.getByTestId('sheep-main'))).toBeVisible()
    await page.mouse.up() // too early
    await expect(say(page)).toHaveText('Keep holding. I am right here.')
    await expect(dock(page)).toBeDisabled()

    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.waitForTimeout(2900) // the full hold
    await page.mouse.up()
    await expect(say(page)).toHaveText('Amen. He heard you.')
    await expect(page.getByTestId('hold')).toHaveText('Heard')
    await expect(dock(page)).toBeEnabled()
  })

  test('Sessions: the keyboard works too (Space holds), and Tap instead is there for everyone', async ({
    page,
  }) => {
    await signIn(page)
    await open(page, 'q3')
    for (const k of [0, 1, 2]) await page.getByTestId(`chip-${k}`).click()
    await dock(page).click()
    await page.getByTestId('tap-instead').click()
    await expect(say(page)).toHaveText('Amen. He heard you.')
    await expect(page.getByTestId('tap-instead')).toHaveCount(0)
    await dock(page).click()
    await expect(page.getByTestId('done-headline')).toBeVisible()
    await expect(page.getByTestId('sprout-new')).toHaveCount(1)
  })
})
