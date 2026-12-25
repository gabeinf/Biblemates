import { useReducedMotion } from 'react-native-reanimated'
import { useEffect } from 'react'
import { Alignment, Fit, RiveView, useRiveFile, useViewModelInstance } from '@rive-app/react-native'
import { RIVE_CONTRACT, setSheepMood } from '../../lib/rive-contract'
import { setSheepTint } from '../../lib/sheep-tint'
import { applySheepLook } from '../../lib/sheepLook'
import { useMyLook } from '../../lib/look-store'
import { LambStatic, type LambProps } from './LambStatic'

/** sheep.riv artboard height / width. */
const ARTBOARD_RATIO = 1.2
const file = require('../../../assets/rive/sheep.riv')

/**
 * Native lamb: the Rive sheep (idle loop; the .riv's own tap listener fires `hop`) on the front view.
 * Side view, reduce-motion and a failed load render the static art. `mood` and `tint` go through the ViewModel
 * `Sheep` of sheep.riv (a number and one color per fill color).
 */
export function LambView(props: LambProps) {
  const reduce = useReducedMotion()
  const { riveFile, error } = useRiveFile(file)
  const { instance } = useViewModelInstance(riveFile, {
    async: true,
    artboardName: RIVE_CONTRACT.lamb.artboard,
  })
  const mine = useMyLook()
  const { mood, tint, shade } = props
  // No explicit look and no tint: this is the player's own sheep.
  const look = props.look ?? (tint ? undefined : mine)
  useEffect(() => {
    if (look) applySheepLook(instance, look, shade)
  }, [instance, look, shade])
  useEffect(() => {
    if (mood) setSheepMood(instance, mood)
  }, [instance, mood])
  useEffect(() => {
    if (tint) setSheepTint(instance, tint)
  }, [instance, tint])
  if (props.view !== 'front' || reduce || error || !riveFile) return <LambStatic {...props} />
  return (
    <LambStatic {...props}>
      {/* The artboard is 400x480: the extra 80 is headroom for tall hats. Keep the sheep where the 400x400 art sat. */}
      <RiveView
        style={{
          height: (props.size ?? 200) * ARTBOARD_RATIO,
          width: props.size ?? 200,
          marginTop: -(props.size ?? 200) * (ARTBOARD_RATIO - 1),
        }}
        file={riveFile}
        artboardName={RIVE_CONTRACT.lamb.artboard}
        stateMachineName={RIVE_CONTRACT.lamb.stateMachine}
        fit={Fit.Contain}
        alignment={Alignment.Center}
        dataBind={instance ?? undefined}
        autoPlay
      />
    </LambStatic>
  )
}
