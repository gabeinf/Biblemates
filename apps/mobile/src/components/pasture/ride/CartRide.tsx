import { useEffect } from 'react'
import { arrive, type Place } from '../store'

/** The cart on its way. It calls `arrive(to)` when it is there. Card 12. */
export function CartRide({ to }: { to: Place }) {
  useEffect(() => arrive(to), [to])
  return null
}
