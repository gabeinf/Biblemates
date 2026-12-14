import { useReducedMotion } from 'react-native-reanimated'
import { Alignment, Fit, RiveView, useRiveFile } from '@rive-app/react-native'
import { RIVE_CONTRACT } from '../../lib/rive-contract'
import { LambStatic, type LambProps } from './LambStatic'

const file = require('../../../assets/rive/biblemates-sheep.riv')

/**
 * Native lamb: the Rive sheep (idle loop; the .riv's own tap listener fires `hop`) on the front view.
 * Side view, reduce-motion and a failed load render the static art. The 0.5 runtime can't set state-machine
 * inputs (`mood` isn't drivable yet), so the idle mood plays until the .riv gains a ViewModel.
 */
export function LambView(props: LambProps) {
  const reduce = useReducedMotion()
  const { riveFile, error } = useRiveFile(file)
  if (props.view !== 'front' || reduce || error || !riveFile) return <LambStatic {...props} />
  return (
    <LambStatic {...props}>
      <RiveView
        style={{ height: props.size ?? 200, width: props.size ?? 200 }}
        file={riveFile}
        artboardName={RIVE_CONTRACT.lamb.artboard}
        stateMachineName={RIVE_CONTRACT.lamb.stateMachine}
        fit={Fit.Contain}
        alignment={Alignment.Center}
        autoPlay
      />
    </LambStatic>
  )
}
