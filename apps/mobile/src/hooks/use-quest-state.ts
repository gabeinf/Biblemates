import { useSyncExternalStore } from 'react'
import { getQuestState, subscribeQuests } from '../lib/quest-store'
import { DAILY_TOTAL, doneCount, type QuestState } from '../lib/quests'

export const useQuestState = (): QuestState => useSyncExternalStore(subscribeQuests, getQuestState)

/** Unfinished daily quests: the red badge on the Quests tab. */
export const useQuestBadge = () => DAILY_TOTAL - doneCount(useQuestState())
