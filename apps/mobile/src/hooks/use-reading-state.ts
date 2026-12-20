import { useMemo, useSyncExternalStore } from 'react'
import { getReadingState, subscribeReading } from '../lib/reading-store'
import { viewOf, type Base, type ReadingState } from '../lib/reading-state'

export const useReadingState = (): ReadingState =>
  useSyncExternalStore(subscribeReading, getReadingState)

/** What the screens show: the server's data with the unsent actions on top. */
export function useReadingView(): Base {
  const s = useReadingState()
  return useMemo(() => viewOf(s), [s])
}
