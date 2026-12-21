import { useEffect, useState } from 'react'
import { watchEntitlement, type Entitlement } from '../lib/purchases'

/** What the (main) layout does with a signed-in player: wait for the store, let them in, or send them to the trial (step 14). */
export type Gate = 'checking' | 'allow' | 'trial'

export const gateFor = (e: Entitlement | null): Gate =>
  e === null ? 'checking' : e === 'none' ? 'trial' : 'allow'

/** A store that never answers must not hold the splash forever: after this long the gate lets the player in. */
export const GATE_TIMEOUT_MS = 6000

export function useEntitlementGate(userId: string | null): Gate {
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null)
  useEffect(() => {
    if (!userId) return
    const stop = watchEntitlement(userId, setEntitlement)
    const t = setTimeout(() => setEntitlement((e) => e ?? 'open'), GATE_TIMEOUT_MS)
    return () => {
      stop()
      clearTimeout(t)
    }
  }, [userId])
  return gateFor(entitlement)
}
