import { useMemo, useSyncExternalStore } from 'react'
import {
  getReadingState,
  getReadingStatus,
  subscribeReading,
  type ReadingStatus,
} from '../lib/reading-store'
import { viewOf, type Base, type ReadingState } from '../lib/reading-state'

export const useReadingState = (): ReadingState =>
  useSyncExternalStore(subscribeReading, getReadingState)

/** Whether the plans and readings are known yet, so "no plan" is only ever said when the server said it. */
export const useReadingStatus = (): ReadingStatus =>
  useSyncExternalStore(subscribeReading, getReadingStatus)

/** What the screens show: the server's data with the unsent actions on top. */
export function useReadingView(): Base {
  const s = useReadingState()
  return useMemo(() => viewOf(s), [s])
}
