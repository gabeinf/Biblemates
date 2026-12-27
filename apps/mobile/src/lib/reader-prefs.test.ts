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
  getItem: (k: string) => mockStore.get(mockKey(k)) ?? null,
  setItem: (k: string, v: string) => void mockStore.set(mockKey(k), v),
}))
/** The real one throws on any other character. */
const mockKey = (k: string) => {
  if (!/^[\w.-]+$/.test(k)) throw new Error('Invalid key')
  return k
}

type Prefs = typeof import('./reader-prefs')
let prefs: Prefs
/** As after a relaunch: nothing in memory. */
const relaunch = () => {
  jest.resetModules()
  prefs = require('./reader-prefs') as Prefs
}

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
  relaunch()
})

describe('reader-prefs', () => {
  it('starts on the KJV and no position', () => {
    expect(prefs.getLastTranslation()).toBe('kjv')
    expect(prefs.getLastPosition()).toBeNull()
  })

  it('keeps translation and position over a relaunch, under names the secure store takes', () => {
    prefs.setLastTranslation('asv')
    prefs.setLastPosition('JHN', 3)
    relaunch()
    expect(mockStore.size).toBe(2)
    expect(local.size).toBe(0)
    expect(prefs.getLastTranslation()).toBe('asv')
    expect(prefs.getLastPosition()).toEqual({ bookId: 'JHN', chapter: 3 })
  })

  it('falls back to the KJV when the saved translation is no longer offered', () => {
    mockStore.set('bible_translation', 'ylt')
    expect(prefs.getLastTranslation()).toBe('kjv')
  })

  it('ignores a corrupt stored position', () => {
    mockStore.set('bible_lastPosition', '{nope')
    expect(prefs.getLastPosition()).toBeNull()
  })

  it('falls back to localStorage on web', () => {
    mockPlatform.OS = 'web'
    prefs.setLastPosition('PSA', 23)
    expect(mockStore.size).toBe(0)
    expect(prefs.getLastPosition()).toEqual({ bookId: 'PSA', chapter: 23 })
  })
})
