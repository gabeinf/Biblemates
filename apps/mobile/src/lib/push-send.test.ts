import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import {
  checkReceipts,
  inQuietHours,
  localNow,
  sendExpoPush,
  type Push,
} from '../../../../supabase/functions/_shared/send'

type Call = { table: string; op: string; args: unknown[] }
let calls: Call[] = []
let waiting: unknown[] = []
/** Notes each finished chain; a select answers with `waiting`. */
const admin = {
  from: (table: string) => {
    let op = ''
    const args: unknown[] = []
    const chain: Record<string, unknown> = {
      then: (done: (v: unknown) => unknown) => {
        calls.push({ table, op, args })
        return Promise.resolve({ data: op === 'select' ? waiting : null, error: null }).then(done)
      },
    }
    for (const k of ['insert', 'delete', 'update', 'select', 'is', 'lt', 'in', 'order', 'limit'])
      chain[k] = (...a: unknown[]) => {
        if (!op) op = k
        args.push(...a)
        return chain
      }
    return chain
  },
}
const of = (table: string, op: string) => calls.filter((c) => c.table === table && c.op === op)

const mockFetch = jest.fn<(url: string, init: { body: string }) => Promise<unknown>>()
const answers = (data: unknown, status = 200) =>
  mockFetch.mockResolvedValueOnce({ ok: status < 400, status, json: async () => data })
const realFetch = globalThis.fetch
let logged: jest.SpiedFunction<typeof console.error>

const TOKEN = 'ExponentPushToken[secret]'
const push = (to = TOKEN): Push => ({
  userId: 'u1',
  kind: 'nudge',
  activityId: 'a1',
  message: { to, body: 'Hi' },
})

beforeEach(() => {
  calls = []
  waiting = []
  mockFetch.mockReset()
  globalThis.fetch = mockFetch as unknown as typeof fetch
  logged = jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  globalThis.fetch = realFetch
  logged.mockRestore()
})

describe('sending', () => {
  it('logs each ticket, counts what Expo took, and forgets a phone that is gone', async () => {
    answers({
      data: [
        { status: 'ok', id: 't1' },
        {
          status: 'error',
          message: `"${TOKEN}" is not a registered push notification recipient`,
          details: { error: 'DeviceNotRegistered' },
        },
      ],
    })
    expect(await sendExpoPush(admin, [push('good'), push()])).toBe(1)
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)[0]).toEqual({ to: 'good', body: 'Hi' })
    const rows = of('push_log', 'insert')[0].args[0] as Record<string, unknown>[]
    expect(rows[0]).toMatchObject({
      ticket: 't1',
      error: null,
      checked_at: null,
      activity_id: 'a1',
    })
    expect(rows[1].error).toMatch(/^DeviceNotRegistered: /)
    expect(rows[1].checked_at).toBeTruthy()
    expect(of('push_tokens', 'delete')[0].args).toEqual(['token', [TOKEN]])
    expect(JSON.stringify([rows[1].error, logged.mock.calls])).not.toContain('secret')
  })

  it('one failed hundred does not stop the next, and its reason is kept', async () => {
    answers({ errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS' }] }, 400)
    answers({ data: [{ status: 'ok', id: 't2' }] })
    expect(
      await sendExpoPush(
        admin,
        Array.from({ length: 101 }, () => push()),
      ),
    ).toBe(1)
    const rows = of('push_log', 'insert')[0].args[0] as { error: string }[]
    expect(rows).toHaveLength(100)
    expect(rows[0].error).toBe('PUSH_TOO_MANY_EXPERIENCE_IDS')
    expect(of('push_tokens', 'delete')).toHaveLength(0)
  })
})

describe('receipts', () => {
  const now = Date.parse('2027-01-02T12:00:00Z')
  const row = (id: number, hoursAgo: number) => ({
    id,
    kind: 'nudge',
    token: `tok${id}`,
    ticket: `t${id}`,
    created_at: new Date(now - hoursAgo * 3_600_000).toISOString(),
  })

  it('tells delivered from refused, waits for one not ready, and gives up after a day', async () => {
    waiting = [row(1, 1), row(2, 1), row(3, 1), row(4, 25), row(5, 1)]
    answers({
      data: {
        t1: { status: 'ok' },
        t2: { status: 'error', message: 'no key', details: { error: 'InvalidCredentials' } },
        t5: { status: 'error', details: { error: 'DeviceNotRegistered' } },
      },
    })
    await checkReceipts(admin, now)
    const updates = of('push_log', 'update').map((c) => [
      (c.args[0] as { error: string | null }).error,
      c.args[2],
    ])
    expect(updates).toEqual([
      [null, [1]],
      ['InvalidCredentials: no key', [2]],
      ['no receipt', [4]],
      ['DeviceNotRegistered', [5]],
    ])
    expect(of('push_tokens', 'delete')[0].args).toEqual(['token', ['tok5']])
  })

  it('asks Expo nothing when nothing waits', async () => {
    await checkReceipts(admin, now)
    expect(mockFetch).not.toHaveBeenCalled()
  })
})

describe('the hour where they are', () => {
  it('reads a zone it does not know as the default, and stops nobody', () => {
    const at = new Date('2027-01-02T17:30:00Z')
    expect(localNow('America/Los_Angeles', at)).toEqual({ hour: 9, date: '2027-01-02' })
    expect(localNow('Mars/Olympus', at)).toEqual({ hour: 12, date: '2027-01-02' })
  })

  it('quiet hours run over midnight, and none are set to begin with', () => {
    expect([21, 22, 3, 7].map((h) => inQuietHours(h, 22, 7))).toEqual([false, true, true, false])
    expect(inQuietHours(3, null, null)).toBe(false)
  })
})
