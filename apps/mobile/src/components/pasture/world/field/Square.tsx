import { useEffect } from 'react'
import { makeMutable, useDerivedValue, useReducedMotion } from 'react-native-reanimated'
import { Group, RoundedRect } from '@shopify/react-native-skia'
import { COLS, ROWS, TH, TOWN, TW } from '@biblemates/pasture'
import { fieldColors as fc } from '../../../../theme/pasture/field'
import { cornerOf, Z } from '../../stage'
import { camera, farm, ui, useFarm } from '../../store'

/** The tile the tool is on. `off`: nothing can go there. */
export const square = makeMutable({ x: 0, y: 0, on: false, off: false })

export function pointAt(c: number, r: number) {
  const f = farm(),
    [x, y] = cornerOf(c, r),
    // laying pieces shows it too
    held = f.st.tool !== 'hand' || (!!ui().build && !f.held),
    on = held && r >= 0 && r < ROWS && c > TOWN && c < COLS
  square.value = { x, y, on, off: on && !f.open(c, r) }
}

/** The selection square, red where nothing can go. A tool just taken in hand shows it in the middle of the view. */
export function Square() {
  const tool = useFarm((f) => f.st.tool)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (tool === 'hand' || reduce) square.value = { ...square.value, on: false }
    else pointAt(Math.floor((camera.x.value + 150) / TW), 6)
  }, [tool, reduce])
  const at = useDerivedValue(() => [{ translateX: square.value.x }, { translateY: square.value.y }])
  const shows = useDerivedValue(() => (square.value.on ? 1 : 0))
  const color = useDerivedValue(() => (square.value.off ? fc.squareOff : fc.square))
  return (
    <Group zIndex={Z.fx + 10} transform={at} opacity={shows}>
      <RoundedRect
        x={-0.5}
        y={-0.5}
        width={TW + 1}
        height={TH + 1}
        r={6.5}
        color={fc.squareRing}
        style="stroke"
        strokeWidth={1}
      />
      <RoundedRect
        x={1}
        y={1}
        width={TW - 2}
        height={TH - 2}
        r={5}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
    </Group>
  )
}
