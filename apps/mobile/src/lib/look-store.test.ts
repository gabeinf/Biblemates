import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockStore = new Map<string, string>()
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => void mockStore.set(k, v),
}))

type Mod = typeof import('./look-store')
let s: Mod
const start = () => {
  jest.resetModules()
  s = jest.requireActual<Mod>('./look-store')
}
const crown = () => ({ ...s.getMyLook(), hat: 'crown' }) as const

beforeEach(() => {
  mockStore.clear()
  start()
})

describe('whose sheep it is', () => {
  it('a sheep made in onboarding is never given to the account that signs in', () => {
    s.setMyLook(crown())
    s.bindLook(null)
    s.bindLook('u1')
    expect(s.getMyLook().hat).toBe('none')
    expect(s.isLookDirty()).toBe(false)
  })

  it('is theirs when the account was just made with it, whichever of the two hears of the account first', () => {
    s.setMyLook(crown())
    s.bindLook('u1')
    s.claimLook('u1')
    expect(s.getMyLook().hat).toBe('crown')
    expect(s.isLookDirty()).toBe(false) // the sign-up call wrote it
    start()
    s.bindLook(null)
    s.setMyLook(crown())
    s.claimLook('u2')
    expect(s.getMyLook().hat).toBe('crown')
  })

  it('comes back on sign-out, also after a closed app, until the player is in the app', () => {
    s.setMyLook(crown())
    s.bindLook('u1')
    start()
    s.bindLook(null)
    expect(s.getMyLook().hat).toBe('crown')
    s.bindLook('u1')
    s.forgetDraftLook()
    s.bindLook(null)
    expect(s.getMyLook().hat).toBe('none')
  })

  it('is plain Woolly again after sign-out, and nothing of it is sent for the next account', () => {
    s.bindLook('u1')
    s.setMyLook(crown())
    s.bindLook(null)
    expect(s.getMyLook().hat).toBe('none')
    s.bindLook('u2')
    expect(s.isLookDirty()).toBe(false)
  })

  it('is not shown to another account when the sign-out was missed', () => {
    s.bindLook('u1')
    s.setMyLook(crown())
    start()
    expect(s.getMyLook().hat).toBe('crown') // the same player: there from the first frame
    s.bindLook('u2')
    expect(s.getMyLook().hat).toBe('none')
  })
})
