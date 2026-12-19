import { useSyncExternalStore } from 'react'
import { getQuestState, subscribeQuests } from '../lib/quest-store'
import { claimableCrates, type QuestState } from '../lib/quests'

export const useQuestState = (): QuestState => useSyncExternalStore(subscribeQuests, getQuestState)

/** Crates ready to open: the red badge on the Quests tab. */
export const useQuestBadge = () => claimableCrates(useQuestState())
