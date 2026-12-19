import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, renderHook } from '@testing-library/react-native'
import { MOOD_PLAYS, useSheepMood } from './use-sheep-mood'

beforeEach(() => {
  jest.useFakeTimers()
})
afterEach(() => {
  jest.useRealTimers()
})

describe('useSheepMood', () => {
  it('starts on the initial mood', async () => {
    expect((await renderHook(() => useSheepMood('excited'))).result.current.mood).toBe('excited')
  })

  it('celebrates for 2.4s then idles', async () => {
    const { result } = await renderHook(() => useSheepMood())
    await act(async () => result.current.play(MOOD_PLAYS.celebrate))
    expect(result.current.mood).toBe('celebrate')
    await act(async () => jest.advanceTimersByTime(2399))
    expect(result.current.mood).toBe('celebrate')
    await act(async () => jest.advanceTimersByTime(1))
    expect(result.current.mood).toBe('idle')
  })

  it('plays happy on a segment switch and excited on Season, each for 1.6s', async () => {
    const { result } = await renderHook(() => useSheepMood())
    await act(async () => result.current.play(MOOD_PLAYS.segment))
    expect(result.current.mood).toBe('happy')
    await act(async () => jest.advanceTimersByTime(1600))
    expect(result.current.mood).toBe('idle')
    await act(async () => result.current.play(MOOD_PLAYS.season))
    expect(result.current.mood).toBe('excited')
    await act(async () => jest.advanceTimersByTime(1600))
    expect(result.current.mood).toBe('idle')
  })

  it('plays jump, then excited, then idle for a finished quest', async () => {
    const { result } = await renderHook(() => useSheepMood())
    await act(async () => result.current.play(MOOD_PLAYS.quest))
    expect(result.current.mood).toBe('jump')
    await act(async () => jest.advanceTimersByTime(2300))
    expect(result.current.mood).toBe('excited')
    await act(async () => jest.advanceTimersByTime(1600))
    expect(result.current.mood).toBe('idle')
  })

  it('cancels the pending reset when a new mood starts, so nothing sticks or cuts it short', async () => {
    const { result } = await renderHook(() => useSheepMood())
    await act(async () => result.current.play(MOOD_PLAYS.segment))
    await act(async () => jest.advanceTimersByTime(1000))
    await act(async () => result.current.play(MOOD_PLAYS.celebrate))
    await act(async () => jest.advanceTimersByTime(700)) // the old 1.6s timer would have fired here
    expect(result.current.mood).toBe('celebrate')
    await act(async () => jest.advanceTimersByTime(1700))
    expect(result.current.mood).toBe('idle')
  })
})
