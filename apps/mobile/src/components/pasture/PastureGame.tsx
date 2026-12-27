import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useFrameCallback, useReducedMotion } from 'react-native-reanimated'
import { stageColors as sc } from '../../theme/pasture/stage'
import { BuildMode } from './build/BuildMode'
import { Hud } from './Hud'
import { Gifts } from './hud/Gifts'
import { GoodMorning } from './night/GoodMorning'
import { Night } from './night/Night'
import { CartRide } from './ride/CartRide'
import { CoopRoom } from './rooms/CoopRoom'
import { HouseRoom } from './rooms/HouseRoom'
import { BagSheet } from './sheets/BagSheet'
import { BoxSheet } from './sheets/BoxSheet'
import { ClosetSheet } from './sheets/ClosetSheet'
import { EatSheet } from './sheets/EatSheet'
import { RebuildSheet } from './sheets/RebuildSheet'
import { ShopSheet } from './shops/ShopSheet'
import { useStage } from './stage'
import { clock, tick, useUi, type SceneState, type SheetState } from './store'
import { Guide } from './story/guide'
import { StoryScene } from './story/StoryScene'
import { TalkCard } from './story/TalkCard'
import { Places } from './world/ground/Places'
import { AnimalLabels } from './world/animals/AnimalLabels'
import { World } from './world/World'

const TICK_MS = 15_000
/** A require under __DEV__ stays out of release bundles. */
const DevPanel = __DEV__
  ? (require('./dev/Panel') as typeof import('./dev/Panel')).DevPanel
  : undefined
const ArtCheck = __DEV__ ? lazy(() => import('./ArtCheck')) : null

/** The whole tab: the world's canvas, what floats over it, and whichever one thing covers it. */
export function PastureGame({ focused, artCheck }: { focused: boolean; artCheck?: boolean }) {
  const stage = useStage()
  const reduce = useReducedMotion()
  const room = useUi((s) => s.room)
  const build = useUi((s) => s.build)
  const scene = useUi((s) => s.scene)

  const beat = useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet'
    clock.value += Math.min(100, timeSincePreviousFrame ?? 0)
  }, false)
  useEffect(() => beat.setActive(focused && !reduce), [beat, focused, reduce])
  useEffect(() => {
    if (!focused) return
    const t = setInterval(tick, TICK_MS)
    return () => clearInterval(t)
  }, [focused])

  if (artCheck && ArtCheck)
    return (
      <Suspense fallback={null}>
        <ArtCheck />
      </Suspense>
    )
  return (
    <View style={styles.wait}>
      <World stage={stage} />
      <Places stage={stage} />
      <AnimalLabels stage={stage} />
      <Guide />
      <Hud focused={focused} />
      <Gifts focused={focused} />
      {build && <BuildMode build={build} />}
      {room === 'house' && <HouseRoom />}
      {room === 'coop' && <CoopRoom />}
      <Sheets />
      {scene && <Scene scene={scene} />}
      <Ride />
      {DevPanel && <DevPanel focused={focused} />}
    </View>
  )
}

function Scene({ scene }: { scene: SceneState }) {
  const test = useUi((s) => s.test)
  if (scene.k === 'night') return <Night key={test} />
  if (scene.k === 'morning') return <GoodMorning />
  if (scene.k === 'talk') return <TalkCard talk={scene} />
  return <StoryScene scene={scene} />
}

/** The cart stays a moment after it has arrived, to close its circle over the place. */
function Ride() {
  const now = useUi((s) => s.ride)
  const [last, setLast] = useState(now)
  if (now && now !== last) setLast(now)
  const gone = useCallback(() => setLast(null), [])
  if (!last) return null
  return <CartRide key={last.to} to={last.to} there={!now} onGone={gone} />
}

/** A sheet stays rendered after it closes, with what it showed last, so it can slide away. */
function Sheets() {
  const now = useUi((s) => s.sheet)
  const [last, setLast] = useState<SheetState | null>(now)
  if (now && now !== last) setLast(now)
  const open = !!now
  if (!last) return null
  if (last.k === 'box') return <BoxSheet open={open} />
  if (last.k === 'bag') return <BagSheet open={open} tab={last.tab} />
  if (last.k === 'eat') return <EatSheet open={open} />
  if (last.k === 'closet') return <ClosetSheet open={open} />
  if (last.k === 'rebuild') return <RebuildSheet open={open} what={last.what} />
  return <ShopSheet open={open} shop={last.shop} seed={last.seed} />
}

const styles = StyleSheet.create({
  wait: { flex: 1, backgroundColor: sc.grass, overflow: 'hidden' },
})
