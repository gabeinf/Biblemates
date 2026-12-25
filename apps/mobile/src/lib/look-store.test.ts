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
  it('a sheep made in onboarding goes along to the new account, still waiting to be sent', () => {
    s.setMyLook(crown())
    s.bindLook(null)
    s.bindLook('u1')
    expect(s.getMyLook().hat).toBe('crown')
    expect(s.isLookDirty()).toBe(true)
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
