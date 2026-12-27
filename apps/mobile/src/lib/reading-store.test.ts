import { beforeEach, describe, expect, it, jest } from '@jest/globals'

// A SecureStore that rejects keys the way the real one does ("." "-" "_" and alphanumerics only).
const mockSaved = new Map<string, string>()
const mockValidKey = (k: string) => /^[\w.-]+$/.test(k)
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => {
    if (!mockValidKey(k)) throw new Error('Invalid key provided to SecureStore')
    return mockSaved.get(k) ?? null
  },
  setItem: (k: string, v: string) => {
    if (!mockValidKey(k)) throw new Error('Invalid key provided to SecureStore')
    mockSaved.set(k, v)
  },
}))

import { viewOf } from './reading-state'
import {
  bindReadingStore,
  chooseTextSize,
  finishReading,
  getReadingState,
  highlightVerse,
  noteVerse,
  openedChapter,
  settleReadingOp,
  subscribeReading,
  startReadingPlan,
} from './reading-store'

const NOW = new Date(2026, 11, 14, 9)

beforeEach(() => {
  mockSaved.clear()
  bindReadingStore(null)
})

describe('reading store', () => {
  it('saves everything on the device and restores it after a relaunch (native keys are valid)', () => {
    bindReadingStore('user-1')
    startReadingPlan('psalms-30', NOW)
    finishReading('PSA', 1, NOW)
    highlightVerse('PSA', 1, 2, '#D6F0C2')
    noteVerse('PSA', 1, 2, 'Delight.')
    openedChapter('PSA', 1)
    chooseTextSize(2)
    expect(mockSaved.size).toBe(1) // it did save: an invalid key would have been swallowed and left this at 0

    bindReadingStore(null) // relaunch
    expect(getReadingState().outbox).toEqual([])
    bindReadingStore('user-1')
    const v = viewOf(getReadingState())
    expect(v.plans['psalms-30']).toMatchObject({ active: true, completed: [1] })
    expect(v.highlights['PSA:1:2']).toBe('#D6F0C2')
    expect(v.notes['PSA:1:2']).toBe('Delight.')
    expect(getReadingState().recent).toEqual(['PSA:1'])
    expect(getReadingState().textSize).toBe(2)
    expect(getReadingState().outbox).toHaveLength(4) // still unsent, so still queued
  })

  it('does not pay twice across a relaunch', () => {
    bindReadingStore('user-1')
    expect(finishReading('JHN', 3, NOW).logged).toBe(true)
    bindReadingStore(null)
    bindReadingStore('user-1')
    expect(finishReading('JHN', 3, NOW).logged).toBe(false)
    expect(getReadingState().outbox).toHaveLength(1)
  })

  it('keeps each account’s reading separate', () => {
    bindReadingStore('user-1')
    finishReading('JHN', 3, NOW)
    bindReadingStore('user-2')
    expect(viewOf(getReadingState()).log).toEqual([])
    bindReadingStore('user-1')
    expect(viewOf(getReadingState()).log).toHaveLength(1)
  })

  it('settling an op moves it into the base and keeps it after a relaunch', () => {
    bindReadingStore('user-1')
    finishReading('JHN', 3, NOW)
    settleReadingOp(getReadingState().outbox[0].id)
    bindReadingStore(null)
    bindReadingStore('user-1')
    expect(getReadingState().outbox).toEqual([])
    expect(getReadingState().base.chapters).toBe(1)
  })

  it('colors and notes several verses in one go', () => {
    bindReadingStore('several')
    const heard = jest.fn()
    const off = subscribeReading(heard)
    highlightVerse('JHN', 3, [16, 17], '#FFE9A8')
    noteVerse('JHN', 3, [16, 17], 'So loved.')
    off()
    expect(heard).toHaveBeenCalledTimes(2)
    expect(viewOf(getReadingState())).toMatchObject({
      highlights: { 'JHN:3:16': '#FFE9A8', 'JHN:3:17': '#FFE9A8' },
      notes: { 'JHN:3:16': 'So loved.', 'JHN:3:17': 'So loved.' },
    })
  })
})
