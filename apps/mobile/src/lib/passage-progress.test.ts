import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { bindReadingStore } from './reading-store'
import { addProgress, getProgress, isRead, saveProgress } from './passage-progress'

const mockDisk = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockDisk.get(k) ?? null,
  setItem: (k: string, v: string) => void mockDisk.set(k, v),
}))

const TODAY = new Date(2026, 11, 26, 12)
const relaunch = (user = 'u1') => {
  bindReadingStore(null)
  getProgress('x', TODAY) // nobody: what is in memory goes
  bindReadingStore(user)
}
beforeEach(() => {
  mockDisk.clear()
  relaunch()
})

describe('when a passage counts as read', () => {
  // 600 words: three minutes at a calm pace, so a third is one minute
  it('its end was on screen and a third of the reading time has passed', () => {
    expect(isRead({ secs: 59, end: true }, 600)).toBe(false) // swiped straight to the end
    expect(isRead({ secs: 60, end: true }, 600)).toBe(true)
    expect(isRead({ secs: 170, end: false }, 600)).toBe(false)
  })
  it('or three minutes in it, however long it is', () => {
    expect(isRead({ secs: 180, end: false }, 3000)).toBe(true)
    expect(isRead({ secs: 180, end: true }, 3000)).toBe(true)
  })
})

describe('progress', () => {
  it('continues after leaving and after a relaunch, per passage and player', () => {
    addProgress('PSA:23', { secs: 12 }, TODAY)
    addProgress('PSA:23', { end: true }, TODAY)
    saveProgress()
    relaunch()
    expect(getProgress('PSA:23', TODAY)).toEqual({ secs: 12, end: true })
    expect(getProgress('PSA:24', TODAY)).toEqual({ secs: 0, end: false })
    relaunch('u2')
    expect(getProgress('PSA:23', TODAY)).toEqual({ secs: 0, end: false })
  })

  it('starts again the next day, and from a broken copy', () => {
    addProgress('PSA:23', { secs: 12 }, TODAY)
    saveProgress()
    expect(getProgress('PSA:23', new Date(2026, 11, 27, 8)).secs).toBe(0)
    relaunch()
    mockDisk.set('passages_v1_u1', '{"day":')
    relaunch()
    expect(getProgress('PSA:23', TODAY).secs).toBe(0)
  })
})
