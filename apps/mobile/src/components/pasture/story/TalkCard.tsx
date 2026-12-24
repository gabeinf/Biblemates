import { Stub } from '../parts/Stub'
import { endScene, type SceneState } from '../store'

/** A talk: the line, then the verse. 3 energy when it closes. Card 9. */
export function TalkCard({ talk }: { talk: Extract<SceneState, { k: 'talk' }> }) {
  return <Stub name={talk.who} onClose={endScene} />
}
