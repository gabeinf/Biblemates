import { useEffect, useMemo } from 'react'
import { useReducedMotion } from 'react-native-reanimated'
import { Skia, useTypeface } from '@shopify/react-native-skia'
import { Rubik_800ExtraBold } from '@expo-google-fonts/rubik/800ExtraBold'
import type { Stage } from '../stage'
import { onTap, ui, useFarm, useUi } from '../store'
import { animalAt, greet, step, sync, useBarnabyOut, useHerd } from './animals/herd'
import { Walker } from './animals/Walker'

/** How often somebody may fall asleep, arrive or set off. */
const STEP_MS = 250

/** The flock, Barnaby and the townsfolk. Taps on them: `onTap(30, …)`. */
export function Animals({ stage: { u } }: { stage: Stage }) {
  const rest = useReducedMotion()
  // everything that changes who is out
  const who = useFarm((f) => {
    const s = f.st
    return `${s.barn}${s.wellok} ${s.g} ${s.ch} ${s.day} ${s.bl.map((b) => `${b.c},${b.r},${b.done}`)}`
  })
  const opened = useFarm()
  const phase = useUi((s) => s.phase)
  const place = useUi((s) => s.place)
  const face = useTypeface(Rubik_800ExtraBold)
  const font = useMemo(() => face && Skia.Font(face, 8), [face])
  const { herd } = useHerd()
  const barnaby = useBarnabyOut()

  useEffect(() => sync(), [who, opened, phase, place])
  useEffect(() => {
    const t = setInterval(() => step(rest), STEP_MS)
    return () => clearInterval(t)
  }, [rest])
  useEffect(
    () =>
      onTap(30, (x, y) => {
        const a = !ui().build && animalAt(x, y)
        if (a) greet(a.name, rest)
        return !!a
      }),
    [rest],
  )
  return herd.map((a, i) =>
    a.kind === 'barnaby' && !barnaby ? null : (
      <Walker
        key={a.name}
        walk={a.walk}
        mode={a.mode}
        flip={a.flip}
        row={a.r}
        kind={a.kind}
        id={a.key}
        svg={a.svg}
        w={a.w}
        h={a.h}
        u={u}
        rest={rest}
        font={font}
        lag={i * 370}
      />
    ),
  )
}
