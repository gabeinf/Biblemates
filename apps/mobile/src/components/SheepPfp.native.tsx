import { useEffect, useState } from 'react'
import {
  Alignment,
  ArtboardByName,
  Fit,
  RiveView,
  type RiveFile,
  type ViewModelInstance,
} from '@rive-app/react-native'
import { AppState } from 'react-native'
import { loadSheepFile } from '../hooks/use-sheep-file'
import { RIVE_CONTRACT } from '../lib/rive-contract'
import { applySheepLook, type SheepLook } from '../lib/sheepLook'
import { PfpFrame, type SheepPfpProps } from './PfpFrame'

type Dressed = { file: RiveFile; instance: ViewModelInstance }
/** Every sheep dressed so far, by look: a picture that comes back is there in its first render. */
// shortcut: never emptied; a circle has a dozen looks, so drop the oldest only if a screen ever shows hundreds
const dressed = new Map<string, Dressed>()
/** What of a look the sheep itself wears: the name and the ring are drawn around it. */
const keyOf = (look: SheepLook) => JSON.stringify({ ...look, name: '', ring: '' })

async function dress(look: SheepLook): Promise<Dressed> {
  const file = await loadSheepFile()
  const key = keyOf(look)
  const had = dressed.get(key)
  if (had) return had
  const model = await file.defaultArtboardViewModelAsync(ArtboardByName(RIVE_CONTRACT.pfp.artboard))
  const instance = await model?.createDefaultInstanceAsync()
  if (!instance) throw new Error('sheep.riv has no pfp')
  applySheepLook(instance, look)
  const sheep = { file, instance }
  dressed.set(key, sheep)
  return sheep
}

/** Loads the sheep and dresses these looks ahead of the screens that show them. Never rejects. */
export const warmSheep = (looks: readonly SheepLook[] = []): Promise<void> =>
  Promise.all([loadSheepFile(), ...looks.map(dress)]).then(
    () => undefined,
    () => undefined, // the pictures themselves show the fallback
  )

/**
 * A player's picture: the head and shoulders of their own sheep, still. `autoPlay={false}` draws a single frame, so the
 * look is written before the view exists and a changed look gets a new view (`key`). While the sheep loads it is the plain
 * ring; the initial shows only when loading has really failed.
 */
export function SheepPfp(props: SheepPfpProps) {
  return <Still key={keyOf(props.look)} {...props} />
}

function Still(props: SheepPfpProps) {
  const { look, size } = props
  const [sheep, setSheep] = useState(() => dressed.get(keyOf(look)))
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (sheep || failed) return
    let live = true
    dress(look).then(
      (s) => live && setSheep(s),
      () => live && setFailed(true),
    )
    return () => void (live = false)
  }, [sheep, failed, look])
  // Tabs stay mounted for days: coming back to the app is a new try.
  useEffect(() => {
    if (!failed) return
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setFailed(false))
    return () => sub.remove()
  }, [failed])
  return (
    <PfpFrame {...props}>
      {failed ? undefined : sheep ? (
        <RiveView
          style={{ width: size, height: size }}
          file={sheep.file}
          artboardName={RIVE_CONTRACT.pfp.artboard}
          stateMachineName={RIVE_CONTRACT.pfp.stateMachine}
          fit={Fit.Contain}
          alignment={Alignment.Center}
          dataBind={sheep.instance}
          autoPlay={false}
          onError={() => setFailed(true)}
        />
      ) : null}
    </PfpFrame>
  )
}
