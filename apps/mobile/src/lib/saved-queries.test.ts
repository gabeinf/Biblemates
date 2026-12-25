import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { QueryClient } from '@tanstack/react-query'

const mockStore = new Map<string, string>()
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => void mockStore.set(k, v),
}))

type Mod = typeof import('./saved-queries')
let qc: QueryClient
let saved: Mod

/** A cold start: new memory, the same device. */
function start() {
  jest.resetModules()
  saved = jest.requireActual<Mod>('./saved-queries')
  qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } })
  saved.keepSaved(qc)
}
const night = { circleId: 'c1', members: [{ userId: 'u2', displayName: 'Boaz' }] }
const fill = () => {
  qc.setQueryData(['circle', 'u1'], { id: 'c1' })
  qc.setQueryData(['circleTonight', 'u1', '2026-12-25'], night)
  qc.setQueryData(['seeds', 'balance', 'u1'], 170)
  qc.setQueryData(['streak', 'u1', 'history'], { completedAt: [], frozen: [] })
}
const onDevice = () => [...mockStore.values()].join('')

beforeEach(() => {
  jest.useFakeTimers()
  mockStore.clear()
  start()
})
afterEach(() => {
  jest.useRealTimers()
})

describe('the saved copy of what the tabs open with', () => {
  it('is back after a cold start, and is old news: the screens still ask the server', () => {
    saved.bindSaved(qc, 'u1')
    fill()
    jest.advanceTimersByTime(2000)
    jest.setSystemTime(Date.now() + 60_000)
    start()
    saved.bindSaved(qc, 'u1')
    expect(qc.getQueryData(['circle', 'u1'])).toEqual({ id: 'c1' })
    expect(qc.getQueryData(['circleTonight', 'u1', '2026-12-25'])).toEqual(night)
    expect(qc.getQueryData(['seeds', 'balance', 'u1'])).toBe(170)
    const at = qc.getQueryState(['circle', 'u1'])!.dataUpdatedAt
    expect(Date.now() - at).toBeGreaterThan(30_000)
  })

  it('keeps "no circle" as an answer, not as a gap', () => {
    saved.bindSaved(qc, 'u1')
    qc.setQueryData(['circle', 'u1'], null)
    saved.flushSaved() // the app went to the background
    start()
    saved.bindSaved(qc, 'u1')
    expect(qc.getQueryData(['circle', 'u1'])).toBeNull()
  })

  it('keeps only the tabs’ own queries', () => {
    saved.bindSaved(qc, 'u1')
    qc.setQueryData(['messages', 'm1'], 'a private talk')
    qc.setQueryData(['seeds', 'history', 'u1'], [])
    jest.advanceTimersByTime(2000)
    expect(onDevice()).toBe('')
  })

  it('goes on sign-out, from memory and from the device', () => {
    saved.bindSaved(qc, 'u1')
    fill()
    saved.bindSaved(qc, null)
    jest.advanceTimersByTime(2000) // the write that was waiting does not bring it back
    expect(qc.getQueryCache().getAll()).toEqual([])
    expect(onDevice()).toBe('')
  })

  it('is never shown to another account, even when the sign-out was missed', () => {
    saved.bindSaved(qc, 'u1')
    fill()
    saved.flushSaved()
    start()
    saved.bindSaved(qc, 'u2')
    expect(qc.getQueryCache().getAll()).toEqual([])
    qc.setQueryData(['circle', 'u2'], null)
    saved.flushSaved()
    expect(onDevice()).not.toContain('Boaz')
  })

  it('does not take an answer that lands after its account has signed out', async () => {
    saved.bindSaved(qc, 'u1')
    let land: (v: unknown) => void = () => undefined
    const asked = qc
      .fetchQuery({ queryKey: ['members', 'c1'], queryFn: () => new Promise((ok) => (land = ok)) })
      .catch(() => undefined)
    await Promise.resolve()
    saved.bindSaved(qc, null)
    saved.bindSaved(qc, 'u2')
    land(['Boaz'])
    await Promise.race([asked, Promise.resolve()])
    await jest.advanceTimersByTimeAsync(2000)
    expect(onDevice()).not.toContain('Boaz')
  })

  it('starts empty from a copy it cannot read', () => {
    for (const bad of ['{', '[]', '{"user":"u1"}', '{"user":"u1","entries":{"circle":null}}']) {
      mockStore.set('saved-queries_v1', bad)
      start()
      saved.bindSaved(qc, 'u1')
      expect(qc.getQueryCache().getAll()).toEqual([])
    }
  })
})
