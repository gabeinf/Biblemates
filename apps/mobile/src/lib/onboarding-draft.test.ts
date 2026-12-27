import { beforeEach, describe, expect, it } from '@jest/globals'
import {
  clearDraft,
  getDraft,
  mergeDraft,
  resetDraftCacheForTests,
  updateDraft,
} from './onboarding-draft'

const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
})

beforeEach(() => {
  store.clear()
  resetDraftCacheForTests()
})

describe('mergeDraft', () => {
  it('adds fields without touching the others', () => {
    expect(mergeDraft({ displayName: 'Ana' }, { daysPerWeek: 5 })).toEqual({
      displayName: 'Ana',
      daysPerWeek: 5,
    })
  })

  it('removes fields set to undefined', () => {
    expect(
      mergeDraft({ path: 'join', inviteCode: 'ABC123' }, { path: 'create', inviteCode: undefined }),
    ).toEqual({
      path: 'create',
    })
  })
})

describe('draft store', () => {
  it('keeps answers while the app is open', () => {
    updateDraft({ circleName: 'The Flock', displayName: 'Ana' })
    updateDraft({ daysPerWeek: 7 })
    expect(getDraft()).toEqual({ circleName: 'The Flock', daysPerWeek: 7, displayName: 'Ana' })
  })

  it('starts over when the app is closed and reopened', () => {
    updateDraft({ circleName: 'The Flock', displayName: 'Ana' })
    resetDraftCacheForTests() // simulate the app being killed and reopened
    expect(getDraft()).toEqual({})
  })

  it('never writes to storage, and deletes a draft an older build saved', () => {
    store.set('onboarding:draft', JSON.stringify({ path: 'create' }))
    expect(getDraft()).toEqual({})
    expect(store.has('onboarding:draft')).toBe(false)
    updateDraft({ friends: [{ id: '1', name: 'Ruth', phone: '555' }] })
    expect(store.size).toBe(0)
  })

  it('clearDraft wipes the draft', () => {
    updateDraft({ path: 'join' })
    clearDraft()
    expect(getDraft()).toEqual({})
  })
})
