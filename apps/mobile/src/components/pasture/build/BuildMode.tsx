import { Stub } from '../parts/Stub'
import type { Stage } from '../stage'
import { setUi, type BuildState } from '../store'

/** The tray and buttons. `mode: 'coop'` places Noa's coop. Card 11. */
export function BuildMode({ build }: { build: BuildState }) {
  return <Stub name={build.mode} onClose={() => setUi({ build: null })} />
}
/** The grid and the ghost in hand, in Skia. Card 11. */
export function BuildLayer(_: { stage: Stage }) {
  return null
}
