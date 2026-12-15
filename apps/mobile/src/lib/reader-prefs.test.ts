import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockStore = new Map<string, string>()
const mockPlatform = { OS: 'ios' }

jest.mock('react-native', () => ({
  Platform: {
    get OS() {
      return mockPlatform.OS
    },
  },
}))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockStore.get(k) ?? null,
  setItem: (k: string, v: string) => void mockStore.set(k, v),
}))

import {
  getLastPosition,
  getLastTranslation,
  setLastPosition,
  setLastTranslation,
} from './reader-prefs'

const local = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
  },
})

beforeEach(() => {
  mockStore.clear()
  local.clear()
  mockPlatform.OS = 'ios'
})

describe('reader-prefs', () => {
  it('defaults to web translation and no position', () => {
    expect(getLastTranslation()).toBe('web')
    expect(getLastPosition()).toBeNull()
  })

  it('persists translation and position through secure-store on native', () => {
    setLastTranslation('kjv' as never)
    setLastPosition('JHN', 3)
    expect(mockStore.size).toBe(2)
    expect(local.size).toBe(0)
    expect(getLastTranslation()).toBe('kjv')
    expect(getLastPosition()).toEqual({ bookId: 'JHN', chapter: 3 })
  })

  it('ignores a corrupt stored position', () => {
    mockStore.set('bible:lastPosition', '{nope')
    expect(getLastPosition()).toBeNull()
  })

  it('falls back to localStorage on web', () => {
    mockPlatform.OS = 'web'
    setLastPosition('PSA', 23)
    expect(mockStore.size).toBe(0)
    expect(getLastPosition()).toEqual({ bookId: 'PSA', chapter: 23 })
  })
})
