import { useSyncExternalStore } from 'react'
import { getJournal, subscribeJournal } from '../lib/journal-store'

export const useJournal = () => useSyncExternalStore(subscribeJournal, getJournal, getJournal)
