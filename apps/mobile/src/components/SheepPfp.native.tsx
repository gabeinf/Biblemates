import { useState } from 'react'
import { Alignment, Fit, RiveView, useViewModelInstance } from '@rive-app/react-native'
import { useSheepFile } from '../hooks/use-sheep-file'
import { RIVE_CONTRACT } from '../lib/rive-contract'
import { applySheepLook } from '../lib/sheepLook'
import { PfpFrame, type SheepPfpProps } from './PfpFrame'

/**
 * A player's picture: the head and shoulders of their own sheep, still. `autoPlay={false}` draws a single frame, so the
 * look is written before the view exists (`onInit`) and a changed look gets a new view (`key`).
 */
export function SheepPfp(props: SheepPfpProps) {
  return <Still key={JSON.stringify(props.look)} {...props} />
}

function Still(props: SheepPfpProps) {
  const { file } = useSheepFile()
  const { instance } = useViewModelInstance(file, {
    async: true,
    artboardName: RIVE_CONTRACT.pfp.artboard,
    onInit: (vmi) => applySheepLook(vmi, props.look),
  })
  const [failed, setFailed] = useState(false)
  return (
    <PfpFrame {...props}>
      {file && instance && !failed ? (
        <RiveView
          style={{ width: props.size, height: props.size }}
          file={file}
          artboardName={RIVE_CONTRACT.pfp.artboard}
          stateMachineName={RIVE_CONTRACT.pfp.stateMachine}
          fit={Fit.Contain}
          alignment={Alignment.Center}
          dataBind={instance}
          autoPlay={false}
          onError={() => setFailed(true)}
        />
      ) : undefined}
    </PfpFrame>
  )
}
