import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, useDerivedValue, useReducedMotion } from 'react-native-reanimated'
import {
  Canvas,
  createPicture,
  Group,
  LinearGradient,
  Path,
  Picture,
  Rect,
  Skia,
  vec,
} from '@shopify/react-native-skia'
import { drawArt, PA, pose, type Farm } from '@biblemates/pasture'
import { HILL_BACK, HILL_FRONT, RAYS, sceneColors as c } from '../../../theme/pasture/scenes'
import { rubik } from '../../../theme/pasture/stage'
import { clip, drawing } from '../art'
import { ArtImage } from '../parts/ArtImage'
import { BigButton } from '../parts/BigButton'
import { Coin } from '../parts/Coin'
import { OutlinedTitle } from '../parts/OutlinedTitle'
import { Flights, type Flight } from '../shops/Flights'
import { useStage } from '../stage'
import { clock, endScene, hour, run, say, setUi, spot, ui, useFarm, useUi } from '../store'

const COUNT_STEPS = 18
/** Coins start at the total and land in the chip; the chapter waits for the last. */
const AFTER_MS = 1700

/** The sale's lines, cheapest first: four, then how many more. */
export function saleLines(f: Farm) {
  const box = f.st.report?.box ?? {}
  return Object.entries(box)
    .sort((a, b) => PA.C[a[0]].price - PA.C[b[0]].price)
    .map(([k, n]) => ({ k, n, coins: n * PA.C[k].sell, name: PA.C[k].name }))
}

/** The greeting of the hour. */
export const goodDay = (h = hour()) =>
  h < 5 || h >= 17 ? 'Good evening' : h < 12 ? 'Good morning' : 'Good afternoon'

/** On to whatever waits; with nothing waiting, a word. */
function done() {
  endScene()
  if (!ui().scene) say('What shall we plant today?', 5000)
}

/** Last night's sale, `farm.collect()`, then `endScene()` looks for a chapter. */
export function GoodMorning() {
  const scene = useUi((s) => s.scene)
  const paid = scene?.k === 'morning' && !!scene.paid
  return paid ? <Paid /> : <Report />
}

function Report() {
  const stage = useStage()
  const { u, short } = stage
  const reduce = useReducedMotion()
  const f = useFarm()
  const lines = saleLines(f)
  const sum = f.st.report?.sum ?? 0
  const top = stage.top * 0.6
  const [title] = useState(() => `${goodDay().toUpperCase()}!`)
  const [counted, setShown] = useState(0)
  const shown = reduce ? sum : counted

  useEffect(() => {
    if (reduce) return
    let i = 0
    let t: ReturnType<typeof setInterval> | undefined
    const wait = setTimeout(
      () => {
        t = setInterval(() => {
          i++
          setShown(Math.round(sum * (1 - Math.pow(1 - i / COUNT_STEPS, 3))))
          if (i >= COUNT_STEPS) clearInterval(t)
        }, 50)
      },
      500 + lines.length * 200,
    )
    return () => {
      clearTimeout(wait)
      clearInterval(t)
    }
  }, [sum, reduce, lines.length])

  const list = short ? 236 : 330
  const collect = () => {
    if (reduce) {
      run((farm) => farm.collect())
      done()
    } else setUi({ scene: { k: 'morning', paid: true } })
  }
  return (
    <View style={[StyleSheet.absoluteFill, styles.back]} accessibilityViewIsModal>
      <Backdrop />
      <View style={{ position: 'absolute', left: 0, right: 0, top: (62 + top) * u }}>
        {/* the afternoon is a long word */}
        <OutlinedTitle size={title.length > 13 ? 26 : 30} style={{ alignSelf: 'center' }}>
          {title}
        </OutlinedTitle>
      </View>
      <Text
        maxFontSizeMultiplier={1.2}
        style={[
          styles.center,
          {
            top: (104 + top) * u,
            fontFamily: rubik[700],
            fontSize: 11.5 * u,
            color: c.sub,
          },
        ]}
      >
        {`${f.seasonName()} ${f.dayOfSeason()} · Barnaby is back from market`}
      </Text>
      <View
        style={{
          position: 'absolute',
          left: 24 * u,
          right: 24 * u,
          top: list * u,
          borderRadius: 18 * u,
          paddingVertical: 12 * u,
          paddingHorizontal: 14 * u,
          backgroundColor: c.list,
          boxShadow: `0 ${4 * u}px 0 ${c.listEdge}`,
        }}
      >
        {lines.slice(0, 4).map((l, i) => (
          <Row key={l.k} at={i} label={`${l.name} × ${l.n}, ${l.coins} coins`}>
            <ArtImage svg={PA.produce(l.k, 26)} size={26} />
            <Words>{`${l.name} × ${l.n}`}</Words>
            <View style={styles.end}>
              <Coin size={14} />
              <Words>{String(l.coins)}</Words>
            </View>
          </Row>
        ))}
        {lines.length > 4 && (
          <Row at={4} label={`and ${lines.length - 4} more`}>
            <Words>{`and ${lines.length - 4} more`}</Words>
          </Row>
        )}
        {/* iOS draws no one-sided dashed border */}
        <View style={[styles.row, { justifyContent: 'space-between', marginTop: 6 * u }]}>
          {Array.from({ length: 28 }, (_, i) => (
            <View key={i} style={{ width: 5 * u, height: 2 * u, backgroundColor: c.rule }} />
          ))}
        </View>
        <View
          accessible
          accessibilityLabel={`Total ${sum} coins`}
          style={[styles.row, { height: 36 * u, gap: 6 * u }]}
        >
          <Words size={19}>Total</Words>
          <View style={[styles.end, { gap: 6 * u }]}>
            <Coin size={26} spin />
            <Words size={19}>{String(shown)}</Words>
          </View>
        </View>
      </View>
      <BigButton
        label="Collect coins"
        onPress={collect}
        style={{ position: 'absolute', left: 18 * u, right: 18 * u, bottom: 34 * u }}
      />
    </View>
  )
}

function Row({ at, label, children }: { at: number; label: string; children: React.ReactNode }) {
  const { u } = useStage()
  return (
    <Animated.View
      entering={FadeInDown.delay(300 + at * 250).duration(350)}
      accessible
      accessibilityLabel={label}
      style={[styles.row, { height: 32 * u, gap: 9 * u }]}
    >
      {children}
    </Animated.View>
  )
}

function Words({ children, size = 12 }: { children: string; size?: number }) {
  const { u } = useStage()
  return (
    <Text
      maxFontSizeMultiplier={1.2}
      style={{ fontFamily: rubik[size > 12 ? 800 : 700], fontSize: size * u, color: c.ink }}
    >
      {children}
    </Text>
  )
}

/** Dawn sky, turning rays, two hills and Barnaby, happy, on one canvas. */
function Backdrop() {
  const { u, height, short } = useStage()
  const barn = useMemo(() => drawing(PA.barnaby({ cls: 'happy' })), [])
  const rays = useMemo(() => Skia.Path.MakeFromSVGString(RAYS)!, [])
  const motion = clip('keeper/barn/happy')
  const turn = useDerivedValue(() => [{ rotate: -((clock.value % 60000) / 60000) * 2 * Math.PI }])
  // short phones: a smaller Barnaby, higher
  const at = short ? { x: 111, y: 128, size: 124 * 0.62 } : { x: 88, y: 186, size: 124 }
  const picture = useDerivedValue(() => {
    const ms = clock.value
    return createPicture((canvas) => {
      'worklet'
      canvas.translate(at.x, at.y)
      canvas.scale(at.size / barn.w, at.size / barn.w)
      drawArt(Skia, canvas, barn, pose(motion, ms))
    })
  })
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Group transform={[{ scale: u }]}>
        <Rect x={0} y={0} width={299} height={height}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, 647)}
            colors={c.dawn}
            positions={[0, 0.38, 0.6]}
          />
        </Rect>
        <Group origin={vec(150, 250)} transform={turn}>
          <Path path={rays} color={c.ray} />
        </Group>
        <Path path={HILL_BACK} color={c.hillBack} />
        <Path path={HILL_FRONT} color={c.hillFront} />
        <Rect x={0} y={600} width={299} height={Math.max(0, height - 600)} color={c.hillFront} />
        <Picture picture={picture} />
      </Group>
    </Canvas>
  )
}

/** Collected: the coins fly over the farm to the chip, which counts them in. */
function Paid() {
  const { u, short, top } = useStage()
  const f = useFarm()
  const [coins] = useState<Flight[]>(() => {
    const sum = f.st.report?.sum ?? 0,
      rows = Math.min(5, saleLines(f).length),
      from = { x: 240, y: (short ? 236 : 330) + 36 + rows * 32 },
      chip = spot('coins') ?? { x: 225, y: 14 + top, w: 64, h: 26 },
      svg = PA.coin(40)
    return Array.from({ length: Math.min(16, 6 + Math.round(sum / 25)) }, (_, i) => ({
      id: i,
      svg,
      size: 20,
      delay: i * 55,
      from: {
        x: (from.x - 90 + ((i * 37) % 130)) * u,
        y: (from.y - 20 + ((i * 23) % 60)) * u,
      },
      to: { x: (chip.x + 14) * u, y: (chip.y + chip.h / 2) * u },
    }))
  })
  const [items, setItems] = useState(coins)
  // the first coin to land pays: the chip counts up from there
  const land = useCallback((id: number) => {
    run((farm) => farm.collect())
    setItems((list) => list.filter((x) => x.id !== id))
  }, [])
  useEffect(() => {
    const t = setTimeout(() => {
      run((farm) => farm.collect())
      done()
    }, AFTER_MS)
    return () => clearTimeout(t)
  }, [])
  return (
    <View style={StyleSheet.absoluteFill}>
      <Flights items={items} land={land} />
    </View>
  )
}

const styles = StyleSheet.create({
  back: { overflow: 'hidden' },
  center: { position: 'absolute', left: 0, right: 0, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  end: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 },
})
