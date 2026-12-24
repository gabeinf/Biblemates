import { Stub } from '../parts/Stub'
import { arrive, type Place } from '../store'

/** The cart on its way. It calls `arrive(to)` when it is there. Card 12. */
export function CartRide({ to }: { to: Place }) {
  return <Stub name={to === 'town' ? 'Off to town' : 'Heading home'} onClose={() => arrive(to)} />
}
