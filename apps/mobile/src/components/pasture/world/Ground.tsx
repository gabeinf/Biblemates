import { useEffect, useMemo } from 'react'
import { useDerivedValue, useReducedMotion } from 'react-native-reanimated'
import {
  BlendMode,
  BlurMask,
  Circle,
  createPicture,
  Group,
  LinearGradient,
  Picture,
  Rect,
  vec,
  type SkPaint,
} from '@shopify/react-native-skia'
import { air as colors, HILL_FAR, HILL_NEAR, MOON, SUN } from '../../../theme/pasture/ground'
import { still } from '../art'
import { finger, resting } from '../input'
import { WORLD, Z, type Stage } from '../stage'
import { camera, clock, light, onTap, useFarm, useUi } from '../store'
import {
  airKit,
  drawAir,
  drawFireflies,
  drawSmoke,
  drawWeather,
  fill,
  filtered,
  fireflyKit,
  hillFilter,
  radial,
  STARS,
  weather,
} from './ground/air'
import { hello } from './ground/hello'
import { flat, LAND_HEIGHT, landBase, landSvg } from './ground/land'
import { moonAt, skyAt, sunAt } from './ground/sky'
import { Sprite } from './ground/Sprite'
import { tapGround } from './ground/taps'
import { chimneys, glows, spots, things, under } from './ground/town'
import { useTown } from './ground/useTown'

const behind = (paint: SkPaint) => {
  paint.setBlendMode(BlendMode.DstOver)
  return paint
}
const SCREEN = { x: 0, y: -40, width: 299, height: 760 }

/**
 * Behind the world and not moved by the camera: sun and hills (which follow `camera.x` at 0.16 and 0.36). The sky itself, with the
 * moon and stars, comes last and goes under everything: see `Light`. Card 3.
 */
export function Sky({ stage }: { stage: Stage }) {
  const barn = useFarm((f) => f.st.barn),
    season = useFarm((f) => f.sea()),
    phase = useUi((s) => s.phase)
  const warm = phase === 'dawn' || phase === 'gold',
    drop = -stage.pan.min
  // moved off screen when down: an opacity layer would cost a full screen every frame
  const sun = useDerivedValue(() => {
    const at = sunAt(light.value)
    return [{ translateX: at.up ? at.x : -999 }, { translateY: at.y + drop }]
  })
  const filter = useMemo(() => {
    const steps = hillFilter(barn, season)
    return steps ? filtered(...steps) : undefined
  }, [barn, season])
  return (
    <Group>
      <Group transform={sun}>
        <Group origin={vec(35, 35)} transform={[{ scale: warm ? 1.25 : 1 }]}>
          {warm && (
            <Circle cx={35} cy={35} r={20} color={colors.sunGlow}>
              <BlurMask blur={7} style="normal" />
            </Circle>
          )}
          <Picture picture={still(SUN)} />
        </Group>
      </Group>
      <Group layer={filter}>
        <Hills svg={HILL_FAR} width={420} top={-58} far={0.16} />
        <Hills svg={HILL_NEAR} width={560} top={-52} far={0.36} />
      </Group>
    </Group>
  )
}

/** One range twice, the second mirrored so the two meet. */
function Hills(p: { svg: string; width: number; top: number; far: number }) {
  const { far, top, width } = p
  const transform = useDerivedValue(() => [
    { translateX: -camera.x.value * far },
    { translateY: top - camera.y.value },
  ])
  const picture = still(p.svg)
  return (
    <Group transform={transform}>
      <Picture picture={picture} />
      <Group transform={[{ translateX: 2 * width }, { scaleX: -1 }]}>
        <Picture picture={picture} />
      </Group>
    </Group>
  )
}

/** Land, town, buildings, gates and what a tap on them opens (`onTap(20, …)`). Card 3. */
export function Ground({ stage }: { stage: Stage }) {
  const town = useTown(),
    shut = useUi((s) => s.shut),
    boxOpen = useUi((s) => s.sheet?.k === 'box'),
    reduce = useReducedMotion()
  const { ch, barn, wellok, season } = town
  const land = useMemo(() => landSvg({ ch, barn, wellok, season }), [ch, barn, wellok, season])
  const list = useMemo(() => things(town, shut, boxOpen), [town, shut, boxOpen])
  const smokeAt = useMemo(() => chimneys(ch), [ch])
  const puff = useMemo(() => fill(colors.white), [])
  const smoke = useDerivedValue(() => {
    const ms = reduce ? 0 : clock.value
    return createPicture(
      (c) => {
        'worklet'
        if (!reduce) drawSmoke(c, ms, smokeAt, puff)
      },
      { x: 0, y: 340, width: 420, height: 180 },
    )
  })
  useEffect(() => onTap(20, tapGround), [])
  // what a resting finger is on shrinks a little, like a button
  const hits = useMemo(() => spots(town), [town]),
    building = useUi((s) => !!s.build),
    { u } = stage
  const pressed = useDerivedValue(() => {
    const f = finger.value,
      // read before the finger: a view that starts to move lets go
      cx = camera.x.value,
      cy = camera.y.value
    if (!resting.value || !f || building) return ''
    return under(hits, f.x / u + cx, f.y / u + cy)?.id ?? ''
  })
  // the lowest visible point is a phone's height under the camera
  const low = stage.height + stage.pan.max
  return (
    <>
      <Group zIndex={Z.land}>
        {low > LAND_HEIGHT && (
          <Rect
            x={0}
            y={LAND_HEIGHT}
            width={WORLD + 72}
            height={low - LAND_HEIGHT}
            color={landBase(land)}
          />
        )}
        <Picture picture={still(flat(land))} />
      </Group>
      {list.map((t) => (
        <Sprite key={t.id} thing={t} reduce={reduce} pressed={pressed} />
      ))}
      <Group zIndex={Z.still}>
        <Picture picture={smoke} />
      </Group>
    </>
  )
}

/**
 * Over the world and not moved by the camera: the tint of the hour, lamp glows, weather. Then the sky, under everything there is:
 * until now the canvas is empty where it shows, so the tint (`modulate`: a multiply that keeps what is empty empty) leaves it out, and
 * the moon and stars are white and behind the hills, with no layer. World.tsx gives the canvas a surface that can be empty. Card 3.
 */
export function Light({ stage }: { stage: Stage }) {
  const town = useTown(),
    phase = useUi((s) => s.phase),
    shut = useUi((s) => s.shut),
    day = useFarm((f) => f.st.day),
    reduce = useReducedMotion()
  const drop = -stage.pan.min
  const { barn, season } = town

  useEffect(() => hello(phase), [phase, day])

  const tint = useDerivedValue(() => skyAt(light.value).tint)
  const sky = useDerivedValue(() => {
    const s = skyAt(light.value)
    return [s.skyTop, s.skyLow]
  })
  const moved = useDerivedValue(() => [
    { translateX: -camera.x.value },
    { translateY: -camera.y.value },
  ])

  const kit = useMemo(() => airKit(), [])
  const air = useDerivedValue(() => {
    const ms = clock.value
    return createPicture((c) => {
      'worklet'
      if (!reduce) drawAir(c, ms, phase, kit)
    }, SCREEN)
  })
  const bits = useMemo(() => weather(barn ? season : 1), [barn, season])
  const falling = useDerivedValue(() => {
    const ms = clock.value
    return createPicture((c) => {
      'worklet'
      if (!reduce) drawWeather(c, ms, bits)
    }, SCREEN)
  })

  // alpha goes on the paints: a Group's opacity skips pictures, and an opacity layer is slow on the web
  const asleep = phase === 'late' || shut
  const lamps = useMemo(() => glows(town, asleep), [town, asleep])
  const lampPaint = useMemo(() => radial(colors.lamp, [0, 0.594, 0.99]), [])
  const glowing = useDerivedValue(() => {
    const a = skyAt(light.value).glow
    return createPicture((c) => {
      'worklet'
      if (a <= 0) return
      lampPaint.setAlphaf(a)
      for (const [x, y, w, h] of lamps) {
        c.save()
        c.translate(x, y)
        c.scale(w / 2, h / 2)
        c.drawCircle(0, 0, 1, lampPaint)
        c.restore()
      }
    })
  })
  const flies = useMemo(() => fireflyKit(), [])
  const fireflies = useDerivedValue(() => {
    const ms = clock.value,
      from = camera.x.value,
      a = skyAt(light.value).glow
    return createPicture(
      (c) => {
        'worklet'
        if (!reduce && a > 0) drawFireflies(c, ms, from, flies, a)
      },
      { x: from - 20, y: 260, width: 340, height: 360 },
    )
  })
  const dot = useMemo(() => behind(fill(colors.white)), [])
  const moonFade = useMemo(() => behind(fill(colors.white)), [])
  const moon = still(MOON)
  const night = useDerivedValue(() => {
    const star = skyAt(light.value).star,
      at = moonAt(light.value)
    return createPicture(
      (c) => {
        'worklet'
        if (star <= 0) return
        // what comes first is in front
        if (at.up) {
          moonFade.setAlphaf(star)
          c.save()
          c.translate(at.x, at.y + drop)
          c.clipRect({ x: 0, y: 0, width: 44, height: 44 }, 1, false)
          c.saveLayer(moonFade)
          c.drawPicture(moon)
          c.restore()
          c.restore()
        }
        for (const s of STARS) {
          dot.setAlphaf(s.a * star)
          c.drawCircle(s.x + s.r, s.y + s.r, s.r, dot)
        }
      },
      { x: 0, y: 0, width: 299, height: 200 + drop },
    )
  })

  return (
    <Group>
      <Picture picture={air} />
      <Rect
        x={0}
        y={0}
        width={stage.width}
        height={stage.height}
        blendMode="modulate"
        color={tint}
      />
      <Picture picture={falling} />
      <Group transform={moved}>
        <Picture picture={glowing} />
        <Picture picture={fireflies} />
      </Group>
      <Picture picture={night} />
      <Rect x={0} y={0} width={stage.width} height={stage.height} blendMode="dstOver">
        <LinearGradient start={vec(0, 0)} end={vec(0, 200)} colors={sky} />
      </Rect>
    </Group>
  )
}
