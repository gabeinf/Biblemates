import { useCallback, useEffect, useRef, useState } from 'react'
import type { SheepMood } from '../lib/rive-contract'

export type MoodStep = { mood: SheepMood; ms: number }

/** Mood sequences for the Quests sheep. Each ends on idle. */
export const MOOD_PLAYS = {
  /** A quest finished (not the fifth): jump, then excited. */
  quest: [
    { mood: 'jump', ms: 2300 },
    { mood: 'excited', ms: 1600 },
  ],
  /** The fifth quest, or a crate opened. */
  celebrate: [{ mood: 'celebrate', ms: 2400 }],
  segment: [{ mood: 'happy', ms: 1600 }],
  season: [{ mood: 'excited', ms: 1600 }],
} as const satisfies Record<string, readonly MoodStep[]>

/**
 * The main sheep's mood. `play` runs a sequence and then returns to `rest` (idle unless a screen has its own resting mood). Starting a new sequence cancels the
 * pending reset, so a mood can never get stuck.
 */
export function useSheepMood(initial: SheepMood = 'idle', rest: SheepMood = 'idle') {
  const [mood, setMood] = useState<SheepMood>(initial)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const play = useCallback((steps: readonly MoodStep[]) => {
    clearTimeout(timer.current)
    const run = (i: number) => {
      if (i >= steps.length) return setMood(rest)
      setMood(steps[i].mood)
      timer.current = setTimeout(() => run(i + 1), steps[i].ms)
    }
    run(0)
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])
  return { mood, play }
}
