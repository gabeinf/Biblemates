import { useSyncExternalStore } from 'react'
import { getContent, getQuestState, subscribeQuests } from '../lib/quest-store'
import { doneCount, questTotal, type QuestState } from '../lib/quests'

export const useQuestState = (): QuestState => useSyncExternalStore(subscribeQuests, getQuestState)

/** What is scheduled (lib/content.ts). */
export const useContent = () => useSyncExternalStore(subscribeQuests, getContent)

/** Unfinished daily quests: the red badge on the Quests tab. */
export function useQuestBadge() {
  const s = useQuestState()
  return questTotal(s) - doneCount(s)
}
