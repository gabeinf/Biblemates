import { useEffect, useRef } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { IN_BAG } from '../../lib/rewards'
import { sproutCaption, sproutStrip } from '../../lib/session-engine'
import { SeedIcon } from '../ui/SeedIcon'
import { Flame } from '../quests/icons'
import { Box, EASE_OUT, Txt } from '../quests/parts'
import { OutlinedTitle } from '../ui/OutlinedTitle'
import { ss } from '../../theme/session'
import { SHEEP, type Less } from './layout'
import { Plate } from './parts'

export type DoneInfo = {
  headline: string
  line: string
  /** Sessions finished today, this one included. */
  sprouts: number
  /** "1 mixed seed". Null while it is not known that the server gives any. */
  reward: string | null
  streak: string
  streakDays: string
  left: string
}

/** The strip's card, and the picture in it. */
const STRIP = 122
const SKY = 86
const PLOT = (k: number) => 22 + k * 34

/** One sprout: stem, two leaves and (on the newest) a gold bud. The newest grows in from its base. */
function Sprout({ k, h, isNew }: { k: number; h: number; isNew: boolean }) {
  const u = useDesignScale()
  const reduce = useReducedMotion()
  const p = useSharedValue(isNew && !reduce ? 0 : 1)
  useEffect(() => {
    if (isNew && !reduce) p.set(withDelay(500, withTiming(1, { duration: 900, easing: EASE_OUT })))
  }, [isNew, reduce, p])
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: p.get() }] }))
  const x = PLOT(k)
  return (
    <Animated.View
      testID={isNew ? 'sprout-new' : 'sprout'}
      pointerEvents="none"
      style={[
        { position: 'absolute', left: 0, top: 0, transformOrigin: `${x * u}px ${76 * u}px` },
        anim,
      ]}
    >
      <Svg width={251 * u} height={86 * u} viewBox="0 0 251 86">
        <G>
          <Path d={`M${x} 76V${76 - h}`} stroke={ss.stem} strokeWidth={3} strokeLinecap="round" />
          <Path d={`M${x} ${72 - h / 2}q-9-1-10-9 8 0 10 9z`} fill={ss.leaf} />
          <Path d={`M${x} ${70 - h / 2}q9-1 10-9-8 0-10 9z`} fill={ss.leafLight} />
          {isNew && <Circle cx={x} cy={74 - h} r={4} fill={ss.bud} />}
        </G>
      </Svg>
    </Animated.View>
  )
}

/**
 * The Done screen's body (the sheep is drawn by the screen): headline, line, the sprout strip, the two tiles and what is left.
 * One under the other, so larger text makes room for itself. `less`: what it gives up on a short phone; `onWords` hears how
 * high its two texts are, in reference px.
 */
export function DoneView({
  d,
  less,
  onWords,
}: {
  d: DoneInfo
  less: Less
  onWords: (high: number) => void
}) {
  const u = useDesignScale()
  const strip = sproutStrip(d.sprouts)
  const high = STRIP - less.strip,
    sky = SKY - less.strip
  const texts = useRef({ line: 0, left: 0 })
  const note = (k: 'line' | 'left') => (e: LayoutChangeEvent) => {
    texts.current[k] = e.nativeEvent.layout.height / u
    const { line, left } = texts.current
    if (line && left) onWords(line + left)
  }
  return (
    <View style={{ alignItems: 'center', gap: 10 * u }}>
      <View
        testID="done-headline"
        style={{
          height: 36 * u,
          marginTop: (SHEEP.top - less.above + SHEEP.done - less.sheep + 3) * u,
          marginBottom: -10 * u,
        }}
      >
        <OutlinedTitle size={21}>{d.headline.toUpperCase()}</OutlinedTitle>
      </View>
      <View style={{ width: 251 * u }} onLayout={note('line')}>
        <Txt
          testID="done-line"
          size={11}
          weight={600}
          lineHeight={14}
          color={ss.doneInk}
          style={{ textAlign: 'center' }}
        >
          {d.line}
        </Txt>
      </View>
      <View
        testID="pasture-strip"
        accessible
        accessibilityLabel={`Your pasture grew, ${sproutCaption(d.sprouts)}`}
      >
        <Plate radius={16} lift={2} style={{ width: 275 * u, height: high * u }}>
          <View style={{ width: 275 * u, height: high * u }} />
        </Plate>
        <Box x={14} y={10}>
          <Txt size={11.5} weight={700} color={ss.ink}>
            Your pasture grew
          </Txt>
        </Box>
        <Box style={{ right: 14 * u, top: 12 * u }}>
          <Txt testID="sprout-count" size={9} weight={600} color={ss.muted}>
            {sproutCaption(d.sprouts)}
          </Txt>
        </Box>
        {/* what is cut away is sky */}
        <Box x={12} y={30} w={251} h={sky}>
          <Svg width={251 * u} height={sky * u} viewBox={`0 ${less.strip} 251 ${sky}`}>
            <Path d="M0 78Q60 70 125 76T251 74V86H0Z" fill={ss.ground} />
            {strip.map((s) =>
              s.grown ? (
                <Ellipse key={s.k} cx={PLOT(s.k)} cy={76} rx={13} ry={4} fill={ss.plot} />
              ) : (
                <Ellipse key={s.k} cx={PLOT(s.k)} cy={76} rx={11} ry={3.5} fill={ss.plotEmpty} />
              ),
            )}
          </Svg>
          <Box x={0} y={-less.strip}>
            {strip
              .filter((s) => s.grown)
              .map((s) => (
                <Sprout key={s.k} k={s.k} h={s.h} isNew={s.isNew} />
              ))}
          </Box>
        </Box>
      </View>
      <View style={{ flexDirection: 'row', gap: 5 * u }}>
        {d.reward && (
          <Tile testID="tile-seeds" label={`${d.reward} earned. ${IN_BAG}`}>
            <SeedIcon size={22 * u} />
            <View style={{ flex: 1 }}>
              <Txt size={11} weight={700} color={ss.ink} numberOfLines={1} fit>
                {`+${d.reward}`}
              </Txt>
              <Txt size={8.5} weight={500} lineHeight={10} color={ss.muted} numberOfLines={2} fit>
                {IN_BAG}
              </Txt>
            </View>
          </Tile>
        )}
        <Tile testID="tile-streak" label={`${d.streak}, ${d.streakDays}`}>
          <Flame size={22 * u} />
          <View>
            <Txt testID="streak-title" size={11} weight={700} color={ss.ink}>
              {d.streak}
            </Txt>
            <Txt size={8.5} weight={500} color={ss.muted}>
              {d.streakDays}
            </Txt>
          </View>
        </Tile>
      </View>
      <View style={{ width: 251 * u, marginTop: 4 * u }} onLayout={note('left')}>
        <Txt
          testID="done-left"
          size={10.5}
          weight={600}
          lineHeight={14}
          color={ss.doneInk}
          style={{ textAlign: 'center' }}
        >
          {d.left}
        </Txt>
      </View>
    </View>
  )
}

function Tile({
  testID,
  label,
  children,
}: {
  testID: string
  label: string
  children: React.ReactNode
}) {
  const u = useDesignScale()
  return (
    <Plate radius={14} lift={2} testID={testID} style={{ width: 135 * u, height: 46 * u }}>
      <View
        accessible
        accessibilityLabel={label}
        style={{
          height: 46 * u,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 7 * u,
          paddingHorizontal: 12 * u,
        }}
      >
        {children}
      </View>
    </Plate>
  )
}
