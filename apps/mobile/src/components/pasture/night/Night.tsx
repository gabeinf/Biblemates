import { Stub } from '../parts/Stub'
import type { Stage } from '../stage'
import { endScene, run } from '../store'

/** From evening to dawn: moves `light`, turns the farm at 60 %, then ends. Card 12. */
export function Night() {
  return (
    <Stub
      name="Good night"
      onClose={() => {
        run((f) => f.turn())
        endScene()
      }}
    />
  )
}
/** The cart leaving with the box and coming back, in Skia. Card 12. */
export function NightLayer(_: { stage: Stage }) {
  return null
}
