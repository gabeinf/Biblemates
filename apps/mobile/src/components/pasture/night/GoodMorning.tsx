import { Stub } from '../parts/Stub'
import { endScene } from '../store'

/** Last night's sale, `farm.collect()`, then `endScene()` looks for a chapter. Card 12. */
export function GoodMorning() {
  return <Stub name="Good morning" onClose={endScene} />
}
