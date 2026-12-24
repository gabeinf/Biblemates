import { Stub } from '../parts/Stub'
import { setUi } from '../store'

/** Inside the coop: feeding and eggs. Card 10. */
export function CoopRoom() {
  return <Stub name="The coop" onClose={() => setUi({ room: null })} />
}
