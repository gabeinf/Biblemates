import { useEffect, useState } from 'react'
import { Pressable } from 'react-native'
import { useDerivedValue, useReducedMotion, useSharedValue } from 'react-native-reanimated'
import { createPicture, Skia, type SkCanvas } from '@shopify/react-native-skia'
import { drawArt, PA, pose, type Compiled } from '@biblemates/pasture'
import { WALLS, roomColors as rc, SPARKLE, WARDROBE_OPEN } from '../../../theme/pasture/rooms'
import { clip, drawing } from '../art'
import { HOUSE_DOOR, useStage } from '../stage'
import { camera, clock, hour, openWardrobe, run, setUi, ui, useFarm, useUi } from '../store'
import { drawDusk, Room, useBackdrop, useRoomLight, type Card, type Point } from './Room'

/** id, name, x, y, w, h, line, verse, reference */
type Thing = [string, string, number, number, number, number, string, string, string]
const THINGS = PA.HOMEB as Thing[]
const MOTES = [
  [96, 300, 0],
  [150, 350, 2],
  [204, 390, 4],
  [122, 230, 5.5],
  [178, 260, 7],
]
const HIT_MS = 340
const SWING_MS = 1600
// the lamp's push: offset, degrees
const SWING = [
  [0, 0],
  [0.15, 16],
  [0.4, -11],
  [0.65, 6],
  [0.85, -3],
  [1, -2],
]

/** The chest's lid lifts off its box. */
const opened = (svg: string) =>
  svg.replace(
    '<g class="cl9"',
    '<g class="cl9" transform="translate(0 14) scale(1 .7) translate(0 -19)"',
  )

/** The wardrobe's doors, between its frame and its drawer, stand open. */
export const wideOpen = (svg: string) =>
  svg.replace(/<path d="M6 13H24V64H6Z.*?(?=<path d="M6 67H42)/, WARDROBE_OPEN)

/** Inside the player's house. The table opens the eat sheet over it, the wardrobe the closet. */
export function HouseRoom() {
  const { u, top, height } = useStage()
  const reduce = useReducedMotion()
  const f = useFarm()
  const light = useRoomLight()
  const back = useBackdrop({ rows: 10, bare: 1, wins: [44, 160], wall: WALLS.house }, light)
  const [open, setOpen] = useState(false)
  const wardrobe = useUi((s) => s.way === 'wardrobe' || s.sheet?.k === 'closet')
  // the room opens out of the house, wherever the view has it
  const [from] = useState<Point>(() => [
    Math.max(0, Math.min(299, HOUSE_DOOR - camera.x.value)),
    250,
  ])
  const [card, setCard] = useState<Card>(() => ({
    id: 0,
    text: PA.HOMEHI[f.st.look._n ? f.st.day % PA.HOMEHI.length : 0],
  }))
  useEffect(() => {
    run(({ st }) => void (st.look._n = 1))
  }, [])
  const hit = useSharedValue({ id: '', at: 0 })

  const things = THINGS.map(([id, , x, y, w, h]) => {
    let svg: string = PA.BP[id](f.st.hm[id] || 0)
    if (id === 'chest' && open) svg = opened(svg)
    if (id === 'closet' && wardrobe) svg = wideOpen(svg)
    return {
      id,
      x,
      y,
      w,
      h,
      art: drawing(svg),
      motion: clip(`home/${id}/0`),
      seen: !!f.st.look[id],
    }
  }).sort((a, b) => (a.id === 'rug' ? -1 : b.id === 'rug' ? 1 : 0))
  const dark = light.dusk ? (light.night ? 0.62 : 0.3) : 0
  const glow = light.night ? 1 : light.dusk ? 0.8 : 0.35

  const star = drawing(SPARKLE)
  const picture = useDerivedValue(() => {
    const t = clock.value,
      tap = hit.value
    return createPicture(
      (c) => {
        'worklet'
        c.scale(u, u)
        back(c)
        // the design lays the dusk under the furniture
        drawDusk(c, dark, glow, top, height, t)
        c.save()
        c.translate(0, top)
        for (const o of things) {
          const since = tap.id === o.id ? t - tap.at : -1
          c.save()
          c.translate(o.x, o.y)
          if (o.id === 'lite' && !reduce) {
            let deg = -2 * Math.cos((Math.PI * t) / 4200)
            if (since >= 0 && since < SWING_MS) {
              let i = 1
              while (SWING[i][0] < since / SWING_MS) i++
              const [a, from] = SWING[i - 1],
                [b, to] = SWING[i]
              deg = from + ((to - from) * (since / SWING_MS - a)) / (b - a)
            }
            c.rotate(deg, o.w / 2, 0)
          } else if (since >= 0 && since < HIT_MS) {
            const k = since / HIT_MS,
              wide =
                k < 0.4 ? k / 0.4 : k < 0.7 ? 1 - ((k - 0.4) / 0.3) * 1.4 : ((k - 1) / 0.3) * 0.4
            c.translate(o.w / 2, o.h)
            c.scale(1 + 0.05 * wide, 1 - 0.05 * wide)
            c.translate(-o.w / 2, -o.h)
          }
          drawArt(Skia, c, o.art, pose(o.motion, t))
          c.restore()
          if (!o.seen) sparkle(c, star, o.x + o.w / 2, o.y + o.h / 2, t)
        }
        if (!reduce) {
          const p = Skia.Paint()
          p.setAntiAlias(true)
          p.setColor(Skia.Color(rc.mote))
          for (const [x, y, lag] of MOTES) {
            const k = ((t / 1000 + lag) % 9) / 9
            p.setAlphaf(0.8 * Math.min(1, k / 0.2, (1 - k) / 0.25))
            c.drawCircle(x + 18 * k, y - 70 * k, 1.5, p)
          }
        }
        c.restore()
      },
      { width: 299 * u, height: height * u },
    )
  })

  const touch = ([id, name, , , , , line, verse, ref]: Thing) => {
    if (ui().way) return // a screen reader can still reach it
    let text = line
    run(({ st }) => {
      if ((id === 'bed' || id === 'rug') && st.look[id])
        st.hm[id] = ((st.hm[id] || 0) + 1) % PA.HCOL
      st.look[id] = 1
    })
    if (id === 'bed') {
      const hrs = Math.ceil((30 - hour()) % 24) || 24
      text = `Morning comes in ${hrs} hour${hrs === 1 ? '' : 's'}. Tap again for another quilt.`
    }
    if (id === 'rug') text = 'Woven by hand. Tap again for other colors.'
    if (id === 'chest') setOpen((o) => !o)
    hit.set({ id, at: clock.value })
    if (id === 'closet') return openWardrobe(reduce)
    setCard((c) => ({
      id: c.id + 1,
      title: name,
      text,
      verse,
      refText: `${ref}, KJV`,
      eat: id === 'table' && f.foods().length ? () => setUi({ sheet: { k: 'eat' } }) : undefined,
    }))
  }

  return (
    <Room title="YOUR HOME" from={from} door={396} picture={picture} card={card}>
      {[...THINGS]
        .sort((a, b) => (a[0] === 'rug' ? -1 : b[0] === 'rug' ? 1 : 0))
        .map((t) => (
          <Pressable
            key={t[0]}
            onPress={() => touch(t)}
            accessibilityRole="button"
            accessibilityLabel={t[1]}
            style={{
              position: 'absolute',
              left: t[2] * u,
              top: (t[3] + top) * u,
              width: t[4] * u,
              height: t[5] * u,
            }}
          />
        ))}
    </Room>
  )
}

/** The twinkle on a thing nobody has touched yet. */
function sparkle(c: SkCanvas, star: Compiled, x: number, y: number, t: number) {
  'worklet'
  const k = (1 - Math.cos((2 * Math.PI * t) / 2200)) / 2
  c.save()
  c.translate(x, y)
  c.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k)
  c.translate(-7, -7)
  drawArt(Skia, c, star)
  c.restore()
}
