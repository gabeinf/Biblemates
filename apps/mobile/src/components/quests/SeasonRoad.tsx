/** The Season tab while a season runs: a slim line that stays still, then the shared goal and your road, one stop a day. The page itself has
 * the season's color (quests.tsx), so nothing here has a box or an edge but the goal's card. */
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Circle, Path, SvgXml } from 'react-native-svg'
import { PA, giftPacks } from '@biblemates/pasture'
import { useDesignScale } from '../../hooks/use-design-scale'
import { barFill } from '../../lib/bar-fill'
import type { WearKind } from '../../lib/closet'
import { useMyLook } from '../../lib/look-store'
import { farmAt, useRewardState } from '../../lib/rewards'
import {
  goalFraction,
  roadLook,
  seasonWords,
  stopState,
  timeLeft,
  type Season,
  type SeasonGift,
  type SeasonState,
} from '../../lib/season'
import { qc } from '../../theme/quests'
import { ClothesArt } from '../ClothesArt'
import { SheepPfp } from '../SheepPfp'
import { SeedIcon } from '../ui/SeedIcon'
import { TAB_SCREEN_GAP } from '../TabScreen'
import { CheckBadge } from './icons'
import { Box, Slab, Txt } from './parts'

type Props = { season: Season; state: SeasonState }

/** A drawing of the farm without its web-only attributes, which are not SVG props. */
const plain = (svg: string) => svg.replace(/ class="[^"]*"| aria-hidden="true"/g, '')

/** What a stop or a level gives, `size` wide (reference px). */
function GiftArt({ gift, id, size }: { gift: SeasonGift; id: string; size: number }) {
  const u = useDesignScale()
  const { bag } = useRewardState()
  const w = size * u
  if (gift.wear) {
    const [kind, what] = gift.wear.split(':') as [WearKind, string]
    return <ClothesArt kind={kind} id={what} width={w * 1.25} height={w} />
  }
  if (gift.coins) return <SvgXml xml={plain(PA.coin(40))} width={w * 0.8} height={w * 0.8} />
  const k = giftPacks({ id, c: gift }, farmAt(bag, new Date()))[0]?.k
  if (k && PA.D[k])
    return <SvgXml xml={plain(PA.decor(k, 28))} width={w * 0.85} height={w * 1.03} />
  return <SeedIcon crop={k} size={w * 0.95} />
}

/** "Together: 40 of 100 stops", and the goal it is of. */
function shared({ season, state }: Props) {
  const next = season.levels.find((l) => state.total < l.need)
  return next
    ? `Together: ${state.total} of ${next.need} stops`
    : `Together: ${state.total} stops. Every goal reached!`
}

/** The slim line, reference px. */
export const LINE = 36

/** Where you are and how far everyone is, always in view. `note`: said for a moment in place of it. A tap goes to the goal's card. */
export function SeasonLine({
  season,
  state,
  now,
  note,
  onPress,
}: Props & { now: Date; note?: string | null; onPress: () => void }) {
  const u = useDesignScale()
  const { levels } = season
  const left = timeLeft(season.ends, now)
  // "7d left": the hours are on the card
  const text = `Stop ${state.days} of ${season.stops} · ${left.replace(/^(\d+d) \d+h/, '$1')}`
  return (
    <Pressable
      testID="season-line"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${season.title}. ${text.replace(' ·', ',')}. ${levels.length ? shared({ season, state }) : ''}`}
      accessibilityHint="Shows the goal"
      style={{ height: LINE * u, paddingHorizontal: 14 * u, justifyContent: 'center', gap: 5 * u }}
    >
      <Txt size={10} weight={600} color={qc.white} numberOfLines={1} fit testID="season-line-text">
        {note ?? text}
      </Txt>
      {levels.length > 0 && (
        <View
          testID="season-line-bar"
          style={{
            height: 4 * u,
            borderRadius: 2 * u,
            backgroundColor: qc.seasonTrack,
            overflow: 'hidden',
          }}
        >
          <View
            style={[
              { backgroundColor: qc.yellow },
              barFill(goalFraction(state.total, levels), 4 * u),
            ]}
          />
        </View>
      )}
    </Pressable>
  )
}

const BAR_W = 222

/** Title, time left and what everyone walks toward. */
export function SeasonGoal({ season, state, now }: Props & { now: Date }) {
  const u = useDesignScale()
  const c = roadLook(season)
  const { levels } = season,
    { total } = state
  const together = shared({ season, state })
  return (
    <View
      testID="season-goal"
      style={{
        height: goalHeight(season) * u,
        paddingTop: GOAL_TOP * u,
        marginHorizontal: 12 * u,
      }}
    >
      <Slab
        w={275}
        h={goalHeight(season) - GOAL_TOP}
        radius={14}
        bg={c.bed}
        edge={qc.cardEdge}
        lift={2}
      >
        <Box x={14} y={9} style={{ right: 14 * u }}>
          <Txt
            testID="season-title"
            accessibilityRole="header"
            size={13}
            weight={700}
            color={qc.white}
            numberOfLines={1}
            fit
          >
            {season.title}
          </Txt>
        </Box>
        <Box x={14} y={27} style={{ right: 14 * u }}>
          <Txt testID="season-meta" size={9.5} weight={500} color={c.sub} numberOfLines={1} fit>
            {`${timeLeft(season.ends, now)} · stop ${state.days} of ${season.stops}`}
          </Txt>
        </Box>
        {levels.length > 0 && (
          <>
            <Box x={14} y={43} style={{ right: 14 * u }}>
              <Txt
                testID="season-together"
                size={9.5}
                weight={600}
                color={qc.white}
                numberOfLines={1}
                fit
              >
                {together}
              </Txt>
            </Box>
            <Box
              testID="season-bar"
              x={14}
              y={69}
              w={BAR_W}
              h={10}
              style={{ borderRadius: 9 * u, backgroundColor: qc.seasonTrack, overflow: 'hidden' }}
            >
              <View
                testID="season-fill"
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={together}
                accessibilityValue={{
                  min: 0,
                  max: levels.at(-1)!.need,
                  now: Math.min(total, levels.at(-1)!.need),
                }}
                style={[
                  { backgroundColor: qc.yellow },
                  barFill(goalFraction(total, levels), 10 * u),
                ]}
              />
            </Box>
            {levels.map((l, i) => {
              const done = total >= l.need
              return (
                <Box
                  key={l.need}
                  testID={`season-level-${i}`}
                  accessible
                  accessibilityLabel={`At ${l.need} stops, for everyone on the road: ${seasonWords(l.gift)}, ${done ? 'reached' : 'not reached yet'}`}
                  x={14 + (BAR_W * (i + 1)) / levels.length - 16}
                  y={61}
                  w={32}
                  style={{ alignItems: 'center', gap: 1 * u }}
                >
                  <View
                    style={[
                      styles.middle,
                      {
                        width: 26 * u,
                        height: 26 * u,
                        borderRadius: 13 * u,
                        borderWidth: 2 * u,
                        borderColor: done ? qc.yellow : c.sub,
                        backgroundColor: done ? qc.doneBg : c.bg,
                      },
                    ]}
                  >
                    <GiftArt gift={l.gift} id={`season:${season.id}:goal:${i + 1}`} size={18} />
                  </View>
                  <Txt size={8} weight={700} color={done ? qc.yellow : c.sub} numberOfLines={1}>
                    {l.need}
                  </Txt>
                </Box>
              )
            })}
          </>
        )}
      </Slab>
    </View>
  )
}
/** Below the fade of the pinned part. */
const GOAL_TOP = 14
const goalHeight = (season: Season) => GOAL_TOP + (season.levels.length ? 104 : 46)

/** The road, in reference px: it swings between two sides, one step down for each stop, from the place where you set out. */
const STEP = 76,
  START = 56,
  LEFT = 84,
  RIGHT = 191,
  NODE = 46
const xOf = (stop: number) => (stop === 0 ? 137.5 : stop % 2 ? LEFT : RIGHT)

/**
 * How the road is laid for a body `height` pt high, so that nothing is half hidden where it opens: a whole number of stops fits, each
 * end between two of them. It opens (`top`, pt) with your sheep near the middle and the next stop below.
 */
export function roadPlan(season: Season, days: number, height: number, u: number) {
  const h = height / u,
    goal = goalHeight(season)
  const rows = Math.max(1, Math.floor(h / STEP)),
    step = h / rows
  // from the very top of the page the body also ends between two stops
  const start = START + ((((h - goal - START + step / 2) % step) + step) % step)
  const at = Math.min(days, season.stops)
  const y = (stop: number) => goal + start + stop * step
  // one row is left below the last stop, for what comes next
  const first = Math.min(at - Math.floor((rows - 1) / 2), season.stops + 2 - rows)
  const fromTop = first < 0 && y(at + 1) < h
  return {
    step,
    start,
    top: fromTop ? 0 : (y(Math.max(0, first)) - step / 2) * u,
    /** The room below the last stop, pt. */
    end: step * u - TAB_SCREEN_GAP,
  }
}
export type RoadPlan = ReturnType<typeof roadPlan>

export function SeasonRoad({
  season,
  state,
  plan,
  onCollect,
}: Props & { plan: RoadPlan; onCollect: (stop: number) => unknown }) {
  const u = useDesignScale()
  const look = useMyLook()
  const c = roadLook(season)
  const { step, start } = plan
  const yOf = (stop: number) => start + stop * step
  const { days } = state,
    at = Math.min(days, season.stops)
  const stops = Array.from({ length: season.stops }, (_, i) => i + 1)
  const sheepX = at === 0 ? xOf(0) - 21 : at % 2 ? 10 : 223
  return (
    <View
      testID="season-road"
      style={{
        marginHorizontal: 12 * u,
        height: (yOf(season.stops) + step / 2) * u,
      }}
    >
      <Box x={14} y={12} style={{ right: 14 * u }}>
        <Txt
          size={9.5}
          weight={600}
          color={c.sub}
          numberOfLines={1}
          fit
          style={{ textAlign: 'center' }}
        >
          One stop for each day with a goal or daily quest
        </Txt>
      </Box>
      <Box
        x={xOf(0) - 10}
        y={yOf(0) - 10}
        w={20}
        h={20}
        style={{ borderRadius: 10 * u, backgroundColor: c.bed }}
      />
      {stops.map((n) => (
        <Piece
          key={n}
          c={c}
          from={xOf(n - 1)}
          to={xOf(n)}
          y={yOf(n - 1)}
          step={step}
          walked={n <= days}
          odd={n % 2 === 1}
        />
      ))}
      {stops.map((n) => (
        <Stop
          key={n}
          n={n}
          y={yOf(n)}
          step={step}
          season={season}
          state={state}
          onCollect={onCollect}
        />
      ))}
      <Box
        testID="season-sheep"
        x={sheepX}
        y={yOf(at) - 21}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <SheepPfp look={look} size={42 * u} />
      </Box>
    </View>
  )
}

/** The stretch between two stops, and the stars or flowers beside it. */
function Piece({
  c,
  from,
  to,
  y,
  step,
  walked,
  odd,
}: {
  c: ReturnType<typeof roadLook>
  from: number
  to: number
  y: number
  step: number
  walked: boolean
  odd: boolean
}) {
  const u = useDesignScale()
  const d = `M${from} 0C${from} ${step * 0.56} ${to} ${step * 0.44} ${to} ${step}`
  return (
    <Box
      x={0}
      y={y}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={275 * u} height={step * u} viewBox={`0 0 275 ${step}`}>
        <Beside c={c} x={odd ? 236 : 34} y={16} r={1.8} />
        <Beside c={c} x={odd ? 22 : 255} y={30} r={1.3} />
        <Path d={d} stroke={c.bed} strokeWidth={20} fill="none" />
        <Path
          d={d}
          stroke={walked ? qc.yellow : qc.seasonTrack}
          strokeWidth={3.5}
          strokeDasharray="7 7"
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Box>
  )
}

/** A star, or a flower of five petals. */
function Beside({
  c,
  x,
  y,
  r,
}: {
  c: ReturnType<typeof roadLook>
  x: number
  y: number
  r: number
}) {
  if (!c.bloom) return <Circle cx={x} cy={y} r={r} fill={c.beside} />
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <Circle
          key={i}
          cx={x + Math.sin(i * 1.2566) * r * 1.5}
          cy={y - Math.cos(i * 1.2566) * r * 1.5}
          r={r}
          fill={c.beside}
        />
      ))}
      <Circle cx={x} cy={y} r={r * 0.8} fill={qc.yellow} />
    </>
  )
}

const WORD = { ahead: 'not reached yet', ready: 'ready to collect', got: 'collected' } as const

function Stop({
  n,
  y,
  step,
  season,
  state,
  onCollect,
}: Props & { n: number; y: number; step: number; onCollect: (stop: number) => unknown }) {
  const u = useDesignScale()
  const c = roadLook(season)
  const is = stopState(state, n)
  const gift = season.rewards[n - 1],
    words = seasonWords(gift)
  const left = n % 2 === 1
  const x = xOf(n) - NODE / 2
  return (
    <Box x={0} y={y - step / 2} w={275} h={step}>
      <Pressable
        testID={`road-stop-${n}`}
        disabled={is !== 'ready'}
        onPress={() => void onCollect(n)}
        accessibilityRole="button"
        accessibilityLabel={`Stop ${n}, ${words}, ${WORD[is]}`}
        accessibilityState={{ disabled: is !== 'ready' }}
        style={StyleSheet.absoluteFill}
      >
        {/* told apart by shape too: a second ring to collect, a check when collected, a broken ring ahead */}
        {is === 'ready' && (
          <Box
            x={x - 5}
            y={(step - NODE) / 2 - 5}
            w={NODE + 10}
            h={NODE + 10}
            style={{
              borderRadius: (NODE / 2 + 5) * u,
              borderWidth: 2 * u,
              borderColor: qc.gold,
            }}
          />
        )}
        <Box
          x={x}
          y={(step - NODE) / 2}
          w={NODE}
          h={NODE}
          style={[
            styles.middle,
            {
              borderRadius: (NODE / 2) * u,
              borderWidth: 3 * u,
              borderStyle: is === 'ahead' ? 'dashed' : 'solid',
              borderColor: is === 'ready' ? qc.gold : is === 'got' ? qc.green : c.sub,
              backgroundColor:
                is === 'ready' ? qc.crateReady : is === 'got' ? qc.doneBg : qc.tileAnswer,
            },
          ]}
        >
          <View style={is === 'ahead' && { opacity: 0.75 }}>
            <GiftArt gift={gift} id={`season:${season.id}:${n}`} size={30} />
          </View>
        </Box>
        {is === 'got' && (
          <Box x={x + NODE - 15} y={(step - NODE) / 2 - 3}>
            <CheckBadge size={18 * u} />
          </Box>
        )}
        <Box
          x={left ? x + NODE + 9 : 14}
          y={0}
          w={left ? 275 - 14 - (x + NODE + 9) : x - 9 - 14}
          h={step}
          style={{ justifyContent: 'center', gap: 1 * u }}
        >
          <Txt size={8.5} weight={600} color={c.sub} style={!left && styles.right}>
            {`Stop ${n}`}
          </Txt>
          <Txt
            size={11}
            weight={600}
            color={qc.white}
            numberOfLines={2}
            fit
            style={!left && styles.right}
          >
            {words}
          </Txt>
          {is === 'ready' && (
            <Txt size={9} weight={700} color={qc.yellow} style={!left && styles.right}>
              Tap to collect
            </Txt>
          )}
        </Box>
      </Pressable>
    </Box>
  )
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  right: { textAlign: 'right' },
})
