import { Stub } from '../parts/Stub'
import { endScene, type SceneState } from '../store'

export type StoryState = Extract<
  SceneState,
  { k: 'intro' | 'chapter' | 'season' | 'built' | 'story' }
>
/** The opening story, chapters, seasons, new buildings, and the beats another slot hands over. Card 9. */
export function StoryScene({ scene }: { scene: StoryState }) {
  return <Stub name={scene.k} onClose={endScene} />
}
