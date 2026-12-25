import { useEffect } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { warmSheep } from '../components/SheepPfp'
import { dayKey } from '../lib/quests'
import { prefetchLaunchData, seedBalanceQuery, sharedStreakQuery, streakHistoryQuery } from './queries'
import { tonightQuery } from './use-circle-fire'
import { looksQuery } from './use-my-look'
import { warmFarm } from './use-pasture'

/** The splash has left and the first tab has settled. */
const AFTER_PAINT_MS = 700

/** Once the first tab is on screen, fetches what the others open with, so switching to one never shows it half empty. */
export function useWarmTabs(on: boolean, userId: string | null, circleId: string | undefined) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!on || !userId) return
    const t = setTimeout(() => void warmTabs(qc, userId, circleId), AFTER_PAINT_MS)
    return () => clearTimeout(t)
  }, [on, userId, circleId, qc])
}

/** Never rejects: a tab that could not be warmed asks again itself. */
async function warmTabs(qc: QueryClient, userId: string, circleId: string | undefined) {
  const circle = async () => {
    const night = await qc.fetchQuery(tonightQuery(qc, userId, dayKey(new Date())))
    const others = night.members.map((m) => m.userId).filter((id) => id !== userId)
    if (others.length) await warmSheep(Object.values(await qc.fetchQuery(looksQuery(others))))
  }
  await Promise.allSettled([
    qc.prefetchQuery(seedBalanceQuery(userId)),
    qc.prefetchQuery(streakHistoryQuery(userId)),
    qc.prefetchQuery(sharedStreakQuery(userId)),
    warmFarm(userId),
    ...(circleId ? [circle(), prefetchLaunchData(qc, circleId)] : []),
  ])
}
