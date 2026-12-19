import { useSyncExternalStore } from 'react'
import { getTodayState, subscribeToday } from '../lib/today-store'
import type { TodayState } from '../lib/today-goals'

export const useTodayState = (): TodayState => useSyncExternalStore(subscribeToday, getTodayState)
