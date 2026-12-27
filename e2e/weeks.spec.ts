// After the first week: the circle's next study, for its owner and a member; and a forgotten password. What the server decides is in
// supabase/tests/database/studies_and_config.test.sql.
import { expect, test, type Page } from '@playwright/test'
import { crowd } from './support/circle-backend'
import { CIRCLE, SUPABASE, localIso, ownedCircle, pageErrors, signIn } from './support/signed-in'
import { streakOf } from './support/streak-backend'

test.beforeEach(() => test.setTimeout(60_000))
test.afterEach(({ page }) => expect(pageErrors.get(page) ?? []).toEqual([]))

const front = (page: Page) => page.locator(':not([inert] *)')
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).and(front(page))
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/screenshots/weeks-${name}.png`, animations: 'disabled' })
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
const day = (n: number) => localIso(new Date(Date.now() + n * 86_400_000))

const STUDIES = [
  ['abide', 'Abide', 'Seven days in John 15 and what it means to remain in Christ.'],
  ['fear', 'Faith Over Fear', 'A 7-day journey through trusting God in uncertain seasons.'],
  ['rest', 'Rest', 'Seven days learning to stop, breathe and receive God’s rest.'],
].map(([slug, title, description]) => ({ id: slug, slug, title, description, total_days: 7 }))
type Row = { id: string; study: string; started_on: string }

/** The circle's studies, newest last. `keep_circle_study` begins Abide; `start_study` begins the pick tomorrow. */
async function studies(page: Page, rows: Row[]) {
  const body = (r?: Row) =>
    r && {
      ...r,
      circle_id: CIRCLE,
      study_id: r.study,
      status: 'active',
      study: {
        ...STUDIES.find((s) => s.id === r.study),
        days: Array.from({ length: 7 }, (_, i) => ({
          id: `${r.study}-${i}`,
          study_id: r.study,
          day_number: i + 1,
          title: `Day ${i + 1}`,
          book_id: 'JHN',
          chapter: i + 1,
          read_minutes: 3,
          question: 'Q',
        })),
      },
    }
  await page.route(`${SUPABASE}/rest/v1/circle_studies*`, (r) => {
    const until = new URL(r.request().url()).searchParams.get('started_on')?.replace('lte.', '')
    const found = body(rows.filter((x) => !until || x.started_on <= until).at(-1))
    return r.fulfill({ json: found ? [found] : [], headers: CORS })
  })
  await page.route(`${SUPABASE}/rest/v1/app_config*`, (r) =>
    r.fulfill({ json: [{ install_url: '', help_email: 'help@example.com' }], headers: CORS }),
  )
  await page.route(`${SUPABASE}/rest/v1/studies*`, (r) =>
    r.fulfill({ json: STUDIES, headers: CORS }),
  )
  await page.route(`${SUPABASE}/rest/v1/rpc/keep_circle_study`, (r) => {
    if (r.request().method() === 'POST')
      rows.push({ id: 'kept', study: 'abide', started_on: day(0) })
    return r.fulfill({ json: true, headers: CORS })
  })
  await page.route(`${SUPABASE}/rest/v1/rpc/start_study`, (r) => {
    if (r.request().method() === 'POST')
      rows.push({
        id: `picked-${rows.length}`,
        study: (r.request().postDataJSON() as { p_study_id: string }).p_study_id,
        started_on: day(1),
      })
    return r.fulfill({ json: null, headers: CORS })
  })
}

async function open(page: Page, rows: Row[], over: Parameters<typeof ownedCircle>[1] = {}) {
  const owned = ownedCircle(crowd('iii'), over)
  await signIn(page, {
    gifts: true,
    streak: streakOf(owned.people),
    circle: { people: owned.people },
    owned,
  })
  await studies(page, rows)
  await page.goto('/circle', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1300) // the splash has faded
}

for (const size of [
  { width: 375, height: 667 },
  { width: 393, height: 852 },
]) {
  const at = `${size.width}x${size.height}`

  test(`the owner picks the next study on the last day, and finds it in Settings, at ${at}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await open(page, [{ id: 'first', study: 'fear', started_on: day(-6) }])
    const card = page.getByTestId('next-study')
    await expect(card).toContainText('You finished Faith Over Fear together.')
    await card.scrollIntoViewIfNeeded()
    await shot(page, `owner-${at}`)
    await button(page, 'Pick the next study').click()
    await expect(page.getByTestId('next-study-sheet')).toBeVisible()
    await page.waitForTimeout(400)
    await shot(page, `sheet-${at}`)
    await page.getByRole('button', { name: /^Rest, 7 days/ }).click()
    await expect(card).toContainText('Rest starts tomorrow.')
    await expect(page.getByTestId('next-study-sheet')).toHaveCount(0)
    await shot(page, `picked-${at}`)
    await button(page, 'Menu').click()
    const row = button(page, 'Change study, Faith Over Fear')
    await expect(page.getByRole('link', { name: 'Get help' })).toHaveCount(1)
    await row.scrollIntoViewIfNeeded()
    await expect(row).toContainText('Rest starts tomorrow.')
    await shot(page, `settings-${at}`)
    await row.click()
    await expect(page.getByTestId('next-study-sheet')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Rest, 7 days/ })).toBeDisabled()
  })

  test(`a member is told who chooses, at ${at}`, async ({ page }) => {
    await page.setViewportSize(size)
    await open(page, [{ id: 'first', study: 'fear', started_on: day(-7) }], {
      owner: crowd('iii')[1].id,
    })
    await expect(page.getByTestId('next-study')).toContainText('is choosing the next one.')
    await expect(button(page, 'Pick the next study')).toHaveCount(0)
    await page.getByTestId('next-study').scrollIntoViewIfNeeded()
    await shot(page, `member-${at}`)
  })

  test(`a forgotten password, at ${at}`, async ({ page }) => {
    await page.setViewportSize(size)
    const errors: string[] = []
    pageErrors.set(page, errors)
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route(`${SUPABASE}/auth/v1/**`, (r) => {
      const verify = r.request().method() === 'POST' && r.request().url().includes('/verify')
      return verify
        ? r.fulfill({
            status: 403,
            json: { code: 'otp_expired', error_code: 'otp_expired', msg: 'x' },
            headers: CORS,
          })
        : r.fulfill({ json: {}, headers: CORS })
    })
    await page.goto('/sign-in', { waitUntil: 'networkidle' })
    await page.waitForTimeout(1300)
    await page.getByLabel('Email').fill('ruth@example.com')
    await shot(page, `sign-in-${at}`)
    await page.getByText('Forgot password?').click()
    await expect(page).toHaveURL(/\/reset-password/)
    await expect(page.getByTestId('email-field')).toHaveValue('ruth@example.com')
    await page.waitForTimeout(500)
    await shot(page, `reset-email-${at}`)
    await button(page, 'Send code').click()
    await expect(page.getByText(/^If ruth@example.com has an account/)).toBeVisible()
    await page.getByLabel('6-digit code').fill('123456')
    await button(page, 'Continue').click()
    await expect(page.getByText(/^That code is wrong or no longer works/)).toBeVisible()
    await shot(page, `reset-code-${at}`)
    await button(page, 'Back').click()
    await button(page, 'Back').click()
    await expect(page).toHaveURL(/\/sign-in/)
  })
}

test('back after weeks away: the next study has begun, and there is nothing to choose', async ({
  page,
}) => {
  await open(page, [{ id: 'first', study: 'fear', started_on: day(-30) }])
  await expect(page.getByTestId('fire-card')).toBeVisible()
  await expect(page.getByTestId('next-study')).toHaveCount(0)
  await button(page, 'Menu').click()
  await expect(button(page, 'Change study, Abide')).toHaveCount(1)
})
