import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { track } from '../lib/analytics'
import { hasSeenPaywall, markPaywallSeen } from '../lib/paywall'
import { loadOffer } from '../lib/purchases'
import { usePlacement } from '../lib/superwall'

const KEY = ['paywall', 'offer'] as const

/** Offer for the paywall sheet; usually already cached by the pre-check below. */
export function usePaywallOffer() {
  return useQuery({ queryKey: KEY, queryFn: loadOffer, staleTime: 5 * 60_000 })
}

/**
 * Registers a Superwall placement: a campaign on the dashboard decides which paywall shows. Until a
 * campaign exists (or if Superwall can't show one), it falls back to our own paywall sheet,
 * and only if a store offering loads. Anything else is a silent no-op, never an error for the caller.
 */
function useShowPlacement(placement: string) {
  const router = useRouter()
  const qc = useQueryClient()

  const openSheet = useCallback(async () => {
    try {
      const { packages } = await qc.fetchQuery({
        queryKey: KEY,
        queryFn: loadOffer,
        staleTime: 5 * 60_000,
      })
      if (!packages.length) return
      markPaywallSeen()
      track('paywall_shown', { placement })
      router.push('/paywall')
    } catch {
      // Never block the caller on the paywall.
    }
  }, [qc, router, placement])

  const { registerPlacement } = usePlacement({
    onPresent: () => {
      markPaywallSeen()
      track('paywall_shown', { placement })
    },
    // A holdout is an experiment arm that must see no paywall, so it gets no fallback either.
    onSkip: (reason) => reason?.type !== 'Holdout' && void openSheet(),
    onError: () => void openSheet(),
  })

  return useCallback(async () => {
    try {
      await registerPlacement({ placement })
    } catch {
      // Never block the caller on the paywall.
    }
  }, [registerPlacement, placement])
}

/** Call when the user completes a reading: shows the paywall the first time only. */
export function useShowPaywallAfterFirstReading() {
  const show = useShowPlacement('first_reading_completed')
  return useCallback(async () => {
    if (!hasSeenPaywall()) await show()
  }, [show])
}

/** Call when the server says the free chat allowance is used up: shows the paywall every time. */
export function useShowPaywallOnChatLimit() {
  return useShowPlacement('chat_limit')
}
