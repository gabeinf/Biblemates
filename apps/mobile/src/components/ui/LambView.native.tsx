import { useReducedMotion } from 'react-native-reanimated'
import { useEffect } from 'react'
import { View } from 'react-native'
import {
  Alignment,
  Fit,
  RiveView,
  useViewModelInstance,
  type ViewModelInstance,
} from '@rive-app/react-native'
import { RIVE_CONTRACT, setSheepMood } from '../../lib/rive-contract'
import { setSheepTint } from '../../lib/sheep-tint'
import { useSheepFile } from '../../hooks/use-sheep-file'
import { DEFAULT_LOOK, applySheepLook, type SheepLook } from '../../lib/sheepLook'
import { useMyLook } from '../../lib/look-store'
import { LambStatic, type LambProps } from './LambStatic'

/** sheep.riv artboard height / width. */
const ARTBOARD_RATIO = 1.2

type Dressed = LambProps & { look: SheepLook }

/**
 * Native lamb: the Rive sheep (idle loop; the .riv's own tap listener fires `hop`) on the front view.
 * Reduce-motion holds it still. Side view and a failed load render the static art, as does reduce-motion for plain
 * Woolly, which is what the art shows. `mood` and `tint` go through the ViewModel `Sheep` of sheep.riv (a number and one
 * color per fill color).
 */
export function LambView(props: LambProps) {
  const reduce = useReducedMotion()
  const mine = useMyLook()
  const { look: who = 'default' } = props
  const look = who === 'mine' ? mine : who === 'default' ? DEFAULT_LOOK : who
  if (props.view !== 'front' || (reduce && look === DEFAULT_LOOK)) return <LambStatic {...props} />
  if (!reduce) return <Live {...props} look={look} />
  return <Still key={JSON.stringify([look, props.shade, props.tint])} {...props} look={look} />
}

/** Everything a sheep wears, written before its view exists: it is never drawn as plain Woolly first. */
function dress(vmi: ViewModelInstance, { look, shade, mood, tint }: Dressed) {
  applySheepLook(vmi, look, shade)
  if (mood) setSheepMood(vmi, mood)
  if (tint) setSheepTint(vmi, tint)
}

/** The moment before the sheep is ready: the static art for plain Woolly (they look the same), an empty place for any other. */
const Loading = (props: Dressed) => (
  <LambStatic {...props}>
    {props.look === DEFAULT_LOOK ? undefined : (
      <View style={{ height: props.size ?? 200, width: props.size ?? 200 }} />
    )}
  </LambStatic>
)

function Live(props: Dressed) {
  const { file, failed } = useSheepFile()
  const { instance } = useViewModelInstance(file, {
    async: true,
    artboardName: RIVE_CONTRACT.lamb.artboard,
    onInit: (vmi) => dress(vmi, props),
  })
  const { mood, tint, shade, look } = props
  useEffect(() => {
    applySheepLook(instance, look, shade) // before the tint, which colours the look it sits on
  }, [instance, look, shade])
  useEffect(() => {
    if (mood) setSheepMood(instance, mood)
  }, [instance, mood])
  useEffect(() => {
    if (tint) setSheepTint(instance, tint)
  }, [instance, tint])
  if (failed) return <LambStatic {...props} />
  if (!file || instance === undefined) return <Loading {...props} />
  return <Drawn {...props} file={file} instance={instance} autoPlay />
}

/** One frame, like SheepPfp: the look is written before the view exists, and a changed look gets a new view (`key`). */
function Still(props: Dressed) {
  const { file, failed } = useSheepFile()
  const { instance, error } = useViewModelInstance(file, {
    async: true,
    artboardName: RIVE_CONTRACT.lamb.artboard,
    onInit: (vmi) => dress(vmi, { ...props, mood: undefined }),
  })
  if (failed || error) return <LambStatic {...props} />
  if (!file || !instance) return <Loading {...props} />
  return <Drawn {...props} file={file} instance={instance} autoPlay={false} />
}

function Drawn({
  file,
  instance,
  autoPlay,
  ...props
}: Dressed & {
  file: NonNullable<ReturnType<typeof useSheepFile>['file']>
  instance: ReturnType<typeof useViewModelInstance>['instance']
  autoPlay: boolean
}) {
  return (
    <LambStatic {...props}>
      {/* The artboard is 400x480: the extra 80 is headroom for tall hats. Keep the sheep where the 400x400 art sat. */}
      <RiveView
        style={{
          height: (props.size ?? 200) * ARTBOARD_RATIO,
          width: props.size ?? 200,
          marginTop: -(props.size ?? 200) * (ARTBOARD_RATIO - 1),
        }}
        file={file}
        artboardName={RIVE_CONTRACT.lamb.artboard}
        stateMachineName={RIVE_CONTRACT.lamb.stateMachine}
        fit={Fit.Contain}
        alignment={Alignment.Center}
        dataBind={instance ?? undefined}
        autoPlay={autoPlay}
      />
    </LambStatic>
  )
}
