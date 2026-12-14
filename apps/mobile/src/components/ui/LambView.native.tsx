import { useReducedMotion } from 'react-native-reanimated'
import { useEffect } from 'react'
import { Alignment, Fit, RiveView, useRiveFile, useViewModelInstance } from '@rive-app/react-native'
import { RIVE_CONTRACT, setSheepMood } from '../../lib/rive-contract'
import { LambStatic, type LambProps } from './LambStatic'

const file = require('../../../assets/rive/biblemates-sheep.riv')

/**
 * Native lamb: the Rive sheep (idle loop; the .riv's own tap listener fires `hop`) on the front view.
 * Side view, reduce-motion and a failed load render the static art. `mood` goes through a ViewModel property,
 * which the .riv doesn't have yet: until it does the instance is missing and the idle mood plays.
 */
export function LambView(props: LambProps) {
  const reduce = useReducedMotion()
  const { riveFile, error } = useRiveFile(file)
  const { instance } = useViewModelInstance(riveFile, {
    async: true,
    artboardName: RIVE_CONTRACT.lamb.artboard,
  })
  const { mood } = props
  useEffect(() => {
    if (mood) setSheepMood(instance, mood)
  }, [instance, mood])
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
        dataBind={instance ?? undefined}
        autoPlay
      />
    </LambStatic>
  )
}
