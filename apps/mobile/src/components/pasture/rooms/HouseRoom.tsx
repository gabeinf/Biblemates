import { Stub } from '../parts/Stub'
import { setUi } from '../store'

/** Inside the player's house. The table opens the eat sheet over it. Card 10. */
export function HouseRoom() {
  return <Stub name="Your house" onClose={() => setUi({ room: null })} />
}
