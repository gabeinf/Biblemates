import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, {
  Easing,
  FadeInDown,
  FadeOut,
  makeMutable,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { Rubik_800ExtraBold } from '@expo-google-fonts/rubik/800ExtraBold'
import { createPicture, Skia, useTypeface } from '@shopify/react-native-skia'
import { drawArt, PA, pose } from '@biblemates/pasture'
import { WALLS, roomColors as rc } from '../../../theme/pasture/rooms'
import { rubik } from '../../../theme/pasture/stage'
import { clip, drawing } from '../art'
import { ArtImage } from '../parts/ArtImage'
import { announce } from '../sheets/common'
import { useStage } from '../stage'
import { clock, isNight, run, setUi, ui, useFarm } from '../store'
import { drawDusk, Room, useBackdrop, useRoomLight, type Card } from './Room'

const nestX = (i: number) => {
  'worklet'
  return 32 + i * 60
}
const START = [
  [4, 2],
  [6, 4],
  [7, 2],
  [3, 5],
]
const HI_MS = 2100
const STAY_MS = 2600
const FED_STAY_MS = 5200
const HOP_MS = 300
const TILE_MS = 330

type Walk = { x0: number; y0: number; x: number; y: number; t0: number; ms: number; hop: number }
type Hen = {
  id: number
  color: string
  name: string
  c: number
  r: number
  mode: 'still' | 'wk' | 'gz' | 'zz'
  flip: boolean
  stay: number
  walk: SharedValue<Walk>
}

/** A hen's box, top left, on the floor's grid. */
const spot = (c: number, r: number) => {
  const g = PA.BGRID
  return { x: g.x + c * g.w - 6, y: g.y + (r + 1) * g.h - 30 }
}
/** The floor, without the perch and the trough. */
const free = (c: number, r: number) =>
  c >= 0 &&
  c < 9 &&
  r >= 1 &&
  r <= 7 &&
  !(c <= 2 && r >= 2 && r <= 5) &&
  !(c >= 3 && c <= 7 && r >= 6)
/** Where a hen is at `now`. */
function at(w: Walk, now: number) {
  'worklet'
  const t = w.ms ? Math.max(0, Math.min(1, (now - w.t0) / w.ms)) : 1,
    jump = (now - w.hop) / HOP_MS
  return {
    x: w.x0 + (w.x - w.x0) * t,
    y: w.y0 + (w.y - w.y0) * t - (jump > 0 && jump < 1 ? Math.sin(jump * Math.PI) * 8 : 0),
  }
}

/** Inside the coop: the hens, the trough and four nests. */
export function CoopRoom() {
  const { u, top, height } = useStage()
  const reduce = useReducedMotion()
  const f = useFarm()
  const { hens: flock, eggs, fed } = f.st
  const light = useRoomLight()
  const back = useBackdrop({ rows: 9, wall: WALLS.coop }, light)
  const face = useTypeface(Rubik_800ExtraBold)
  const [hens] = useState<Hen[]>(() =>
    flock.slice(0, 4).map((h, i) => {
      const [c, r] = START[i],
        p = spot(c, r)
      return {
        id: h.id,
        color: h.c,
        name: h.n,
        c,
        r,
        mode: light.night ? 'zz' : 'still',
        flip: false,
        stay: 0,
        walk: makeMutable<Walk>({ x0: p.x, y0: p.y, ...p, t0: 0, ms: 0, hop: -HOP_MS }),
      }
    }),
  )
  const [, setSteps] = useState(0)
  const redraw = () => setSteps((n) => n + 1)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  /** The hens' own walks: they end when the light turns, whatever else is on its way does not. */
  const walks = useRef(new Set<ReturnType<typeof setTimeout>>())
  const later = (ms: number, then: () => void, set = timers.current) => {
    const id = setTimeout(() => {
      set.delete(id)
      then()
    }, ms)
    set.add(id)
  }
  const send = (h: Hen, c: number, r: number) => {
    const ms = Math.hypot(c - h.c, r - h.r) * TILE_MS,
      from = at(h.walk.value, clock.value),
      p = spot(c, r)
    h.walk.value = { ...h.walk.value, x0: from.x, y0: from.y, ...p, t0: clock.value, ms }
    Object.assign(h, { flip: c < h.c, mode: light.night ? 'zz' : 'wk', c, r })
    redraw()
    later(ms, () => {
      // asleep meanwhile: night fell on the way
      if (h.c !== c || h.r !== r || h.mode !== 'wk') return
      h.mode = 'gz'
      redraw()
    })
  }

  // on the way in, and when night falls or morning comes while you are here
  const setOff = useEffectEvent(() => {
    if (hens.some((h) => (h.mode === 'zz') !== light.night))
      later(0, () => {
        hens.forEach((h) => void (h.mode = light.night ? 'zz' : 'still'))
        redraw()
      })
    const wander = (h: Hen) => {
      const u9 = ui()
      if (!u9.locked && !u9.scene && !(h.stay > clock.value)) {
        const ways = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
          .map(([a, b]) => [
            h.c + a * (1 + Math.floor(Math.random() * 2)),
            h.r + b * (1 + Math.floor(Math.random() * 2)),
          ])
          .filter(([c, r]) => free(c, r))
        if (ways.length)
          send(h, ...(ways[Math.floor(Math.random() * ways.length)] as [number, number]))
      }
      later(2200 + Math.random() * 3600, () => wander(h), walks.current)
    }
    if (!reduce && !light.night)
      hens.forEach((h, i) => later(900 + i * 600, () => wander(h), walks.current))
  })
  useEffect(() => {
    const pending = walks.current
    setOff()
    return () => {
      pending.forEach(clearTimeout)
      pending.clear()
    }
  }, [light.night])
  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const [card, setCard] = useState<Card>(() => {
    const n = flock.length,
      waiting = Object.values(eggs).reduce<number>((a, b) => a + Number(b), 0)
    return {
      id: 0,
      text:
        n && isNight() && !waiting
          ? 'All asleep. The trough can wait until morning.'
          : !n
            ? 'Four nests and fresh straw. Noa has hens at her workshop.'
            : waiting
              ? `${waiting} egg${waiting > 1 ? 's' : ''} waiting. Tap a nest.`
              : flock.some((h) => !fed[h.id])
                ? 'They are looking at the trough. Then at you.'
                : 'Fed and happy. There will be eggs in the morning.',
    }
  })
  const tell = (text: string) => setCard((c) => ({ id: c.id + 1, text }))

  const feed = () => {
    if (!flock.length) return tell('Clean and empty. Noa has hens at her workshop.')
    const hungry = flock.filter((h) => !fed[h.id]).length
    if (!hungry) return tell('They have eaten today. Look at them. So pleased.')
    let ate = 0
    run((farm) => void (ate = farm.feed()))
    if (!ate)
      return tell('Nothing to feed them. They like wheat, barley, millet, corn or mixed seeds.')
    if (!reduce)
      hens.forEach((h, i) => {
        if (!f.st.fed[h.id]) return
        h.stay = clock.value + FED_STAY_MS
        send(h, 3 + i * 1.3, 5)
      })
    tell(
      ate < hungry
        ? `Enough for ${ate}. The others are being very polite about it.`
        : 'There will be eggs in the morning.',
    )
  }

  const [flying, setFlying] = useState<{ id: number; i: number } | null>(null)
  const flights = useRef(0)
  const nest = (i: number) => {
    const h = flock[i]
    if (!h) return tell('An empty nest, ready for somebody.')
    let got = false
    if (eggs[h.id]) run((farm) => (got = farm.takeEgg(i)))
    if (!got)
      return tell(
        fed[h.id]
          ? `${h.n}’s nest. Come back in the morning.`
          : `${h.n}’s nest. Fed hens lay by morning.`,
      )
    if (!reduce) {
      const id = ++flights.current
      setFlying({ id, i })
      later(1100, () => setFlying((now) => (now?.id === id ? null : now)))
    }
    const left = Object.values(f.st.eggs).reduce<number>((a, b) => a + Number(b), 0)
    tell(
      left
        ? `From ${h.n}. ${left} more.`
        : `From ${h.n}, still warm. Eat eggs for ${PA.C.egg.eat} energy, or sell them.`,
    )
  }

  const [hello, setHello] = useState<{ id: number; hen: Hen; text: string } | null>(null)
  const hellos = useRef(0)
  const talk = (h: Hen) => {
    const folk = PA.FOLK.find((x: { n: string }) => x.n === 'Hen')
    h.stay = clock.value + STAY_MS
    let first = false
    run((farm) => void (first = farm.meet(`hen${h.id}`)))
    if (!first) {
      const n = hellos.current++,
        text: string = folk.hi[n % folk.hi.length]
      if (!reduce) h.walk.value = { ...h.walk.value, hop: clock.value }
      setHello({ id: n, hen: h, text })
      announce(`${h.name}: ${text}`)
      later(HI_MS, () => setHello((now) => (now?.id === n ? null : now)))
      return
    }
    const [line, verse, ref] = folk.t[(f.st.day + h.id * 2) % folk.t.length]
    setUi({
      scene: { k: 'talk', who: 'Hen', name: h.name, color: h.color, line, verse, ref },
    })
  }

  const perch = drawing(PA.BP.perch()),
    trough = drawing(PA.BP.trough(flock.filter((h) => fed[h.id]).length))
  const nests = [0, 1, 2, 3].map((i) =>
    drawing(PA.BP.hnest(!!(flock[i] && eggs[flock[i].id]), !!flock[i])),
  )
  const looks = hens.map((h) => ({
    walk: h.walk,
    r: h.r,
    flip: h.flip,
    asleep: h.mode === 'zz',
    art: drawing(PA.hen9(h.color)),
    motion: clip(`walker/hen-${h.color}/${h.mode}`),
  }))
  const font = face && Skia.Font(face, 8)
  const dark = light.dusk ? (light.night ? 0.55 : 0.26) : 0
  const glow = light.dusk ? (light.night ? 0.9 : 0.5) : 0

  const picture = useDerivedValue(() => {
    const t = clock.value,
      where = looks.map((h) => ({ ...at(h.walk.value, t), h }))
    return createPicture(
      (c) => {
        'worklet'
        c.scale(u, u)
        back(c)
        c.save()
        c.translate(0, top)
        const still = (art: typeof perch, x: number, y: number) => {
          'worklet'
          c.save()
          c.translate(x, y)
          drawArt(Skia, c, art)
          c.restore()
        }
        nests.forEach((n, i) => still(n, nestX(i), 164))
        still(perch, 30, 246)
        // the design lays the dusk under the hens and their trough
        c.restore()
        drawDusk(c, dark, glow, top, height, t)
        c.save()
        c.translate(0, top)
        where.sort((a, b) => a.h.r - b.h.r)
        const hen = ({ x, y, h }: (typeof where)[number]) => {
          'worklet'
          const k = Math.min(40 / h.art.w, 30 / h.art.h)
          c.save()
          c.translate(x, y)
          c.save()
          if (h.flip) {
            c.translate(40, 0)
            c.scale(-1, 1)
          }
          c.translate((40 - h.art.w * k) / 2, (30 - h.art.h * k) / 2)
          c.scale(k, k)
          drawArt(Skia, c, h.art, pose(h.motion, t))
          c.restore()
          if (h.asleep && font) {
            const p = Skia.Paint()
            p.setAntiAlias(true)
            for (let i = 0; i < (reduce ? 1 : 3); i++) {
              const s = reduce ? 0.5 : ((t + i * 1400) % 4200) / 4200
              p.setColor(Skia.Color(rc.z))
              p.setAlphaf(reduce ? 0.8 : Math.min(1, s / 0.25, (1 - s) / 0.75))
              c.drawText('z', 33 + 9 * s, 7 - 16 * s, p, font)
            }
          }
          c.restore()
        }
        // the trough stands between the fourth row and the fifth
        where.filter((w) => w.h.r <= 4).forEach(hen)
        still(trough, 104, 330)
        where.filter((w) => w.h.r > 4).forEach(hen)
        c.restore()
      },
      { width: 299 * u, height: height * u },
    )
  })

  const box = (x: number, y: number, w: number, h: number) => ({
    position: 'absolute' as const,
    left: x * u,
    top: (y + top) * u,
    width: w * u,
    height: h * u,
  })
  return (
    <Room title="THE COOP" from={[150, 330]} door={372} picture={picture} card={card}>
      {[0, 1, 2, 3].map((i) => (
        <Pressable
          key={i}
          onPress={() => nest(i)}
          accessibilityRole="button"
          accessibilityLabel={
            flock[i] ? `${flock[i].n}’s nest${eggs[flock[i].id] ? ', one egg' : ''}` : 'Empty nest'
          }
          style={box(nestX(i), 164, 46, 44)}
        />
      ))}
      {/* as drawn: the trough takes a touch before the hens behind it */}
      {hens
        .filter((h) => h.r <= 4)
        .map((h) => (
          <HenButton key={h.id} hen={h} onPress={() => talk(h)} />
        ))}
      <Pressable
        onPress={feed}
        accessibilityRole="button"
        accessibilityLabel="Feed the hens"
        hitSlop={5 * u}
        style={box(104, 330, 128, 34)}
      />
      {hens
        .filter((h) => h.r > 4)
        .map((h) => (
          <HenButton key={h.id} hen={h} onPress={() => talk(h)} />
        ))}
      {flying && <Egg key={flying.id} x={nestX(flying.i) + 23} />}
      {hello && (
        <Bubble key={hello.id} {...at(hello.hen.walk.value, clock.value)} text={hello.text} />
      )}
    </Room>
  )
}

/** Stays with its hen, a little larger than the drawing. */
function HenButton({ hen, onPress }: { hen: Hen; onPress: () => void }) {
  const { u, top } = useStage()
  const { walk } = hen
  const follow = useAnimatedStyle(() => {
    const p = at(walk.value, clock.value)
    return { left: (p.x - 5) * u, top: (p.y - 8 + top) * u }
  })
  return (
    <Animated.View style={[{ position: 'absolute', width: 50 * u, height: 46 * u }, follow]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Talk to ${hen.name}`}
        style={{ flex: 1 }}
      />
    </Animated.View>
  )
}

function Bubble({ x, y, text }: { x: number; y: number; text: string }) {
  const { u, top, height } = useStage()
  return (
    <Animated.View
      pointerEvents="none"
      entering={FadeInDown.duration(170)}
      exiting={FadeOut.duration(300)}
      style={{
        position: 'absolute',
        left: Math.max(0, Math.min(119, x + 20 - 90)) * u,
        width: 180 * u,
        bottom: (height - (y + top - 8)) * u,
        alignItems: 'center',
      }}
    >
      <View
        style={{
          paddingHorizontal: 9 * u,
          paddingVertical: 4 * u,
          borderRadius: 11 * u,
          backgroundColor: rc.white,
          boxShadow: `0 ${2 * u}px 0 ${rc.bubbleEdge}`,
        }}
      >
        <Text
          maxFontSizeMultiplier={1.2}
          style={{ fontFamily: rubik[600], fontSize: 10 * u, lineHeight: 13 * u, color: rc.pill }}
        >
          {text}
        </Text>
      </View>
    </Animated.View>
  )
}

/** The egg leaves its nest for the bag. */
function Egg({ x }: { x: number }) {
  const { u, top } = useStage()
  const k = useSharedValue(0)
  useEffect(() => {
    k.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) })
  }, [k])
  const fly = useAnimatedStyle(() => ({
    opacity: k.value < 0.9 ? 1 : (1 - k.value) * 10,
    transform: [{ translateY: -(76 * k.value + 30 * Math.sin(Math.PI * k.value)) * u }],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { position: 'absolute', left: (x - 12) * u, top: (172 + top) * u, alignItems: 'center' },
        fly,
      ]}
    >
      <Text style={{ fontFamily: rubik[800], fontSize: 13 * u, color: rc.pill }}>+1</Text>
      <ArtImage svg={PA.egg(24)} />
    </Animated.View>
  )
}
