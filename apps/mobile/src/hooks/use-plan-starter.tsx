import { useCallback, useState } from 'react'
import { SwitchSheet } from '../components/study/Sheets'
import { getPlan, type Plan } from '../lib/plans'
import { activePlanId, viewOf } from '../lib/reading-state'
import { getReadingState, startReadingPlan } from '../lib/reading-store'

/**
 * Starting a plan: with another plan active it asks first ("Switch plans?"), otherwise it starts at once.
 * `request(plan, then)` runs `then` after the plan is active. Render `sheet` once in the screen.
 */
export function usePlanStarter() {
  const [asking, setAsking] = useState<{ plan: Plan; from: Plan; then?: () => void } | null>(null)
  const request = useCallback((plan: Plan, then?: () => void) => {
    const active = activePlanId(viewOf(getReadingState()))
    if (active === plan.id) return then?.()
    const from = getPlan(active)
    if (from) return setAsking({ plan, from, then })
    startReadingPlan(plan.id)
    then?.()
  }, [])
  const sheet = (
    <SwitchSheet
      to={asking?.plan ?? null}
      from={asking?.from ?? null}
      onCancel={() => setAsking(null)}
      onConfirm={() => {
        if (!asking) return
        startReadingPlan(asking.plan.id)
        asking.then?.()
        setAsking(null)
      }}
    />
  )
  return { request, sheet }
}
