/** The Season tab while a season runs: the shared goal (stays still) and your road, one stop a day, under a night sky. */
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
import { CheckBadge } from './icons'
import { Box, Rise, Slab, Txt } from './parts'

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

const BAR_W = 222

/** Title, time left and what everyone walks toward. `note`: said for a moment in place of the count. */
export function SeasonGoal({
  season,
  state,
  now,
  note,
}: Props & { now: Date; note?: string | null }) {
  const u = useDesignScale()
  const { levels } = season,
    { total } = state
  const next = levels.find((l) => total < l.need)
  const together = next
    ? `Together: ${total} of ${next.need} stops`
    : `Together: ${total} stops. Every goal reached!`
  return (
    <Rise
      testID="season-goal"
      index={0}
      style={{ marginTop: 4 * u, marginBottom: 10 * u, marginHorizontal: 12 * u }}
    >
      <Slab
        w={275}
        h={levels.length ? 104 : 46}
        radius={14}
        bg={qc.night}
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
          <Txt
            testID="season-meta"
            size={9.5}
            weight={500}
            color={qc.seasonSub}
            numberOfLines={1}
            fit
          >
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
                accessibilityLiveRegion="polite"
              >
                {note ?? together}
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
                        borderColor: done ? qc.yellow : qc.seasonSub,
                        backgroundColor: done ? qc.doneBg : qc.skyGrid,
                      },
                    ]}
                  >
                    <GiftArt gift={l.gift} id={`season:${season.id}:goal:${i + 1}`} size={18} />
                  </View>
                  <Txt
                    size={8}
                    weight={700}
                    color={done ? qc.yellow : qc.seasonSub}
                    numberOfLines={1}
                  >
                    {l.need}
                  </Txt>
                </Box>
              )
            })}
          </>
        )}
      </Slab>
    </Rise>
  )
}

/** The road, in reference px: it swings between two sides, `STEP` down for each stop, from the place where you set out. */
const STEP = 78,
  START = 62,
  LEFT = 84,
  RIGHT = 191,
  NODE = 46
const xOf = (stop: number) => (stop === 0 ? 137.5 : stop % 2 ? LEFT : RIGHT)
const yOf = (stop: number) => START + stop * STEP
/** Where the body starts so that your sheep is in view, with the stop before it. */
export const roadStart = (days: number) => Math.max(0, yOf(days) - 74)

export function SeasonRoad({
  season,
  state,
  onCollect,
}: Props & { onCollect: (stop: number) => unknown }) {
  const u = useDesignScale()
  const look = useMyLook()
  const { days } = state,
    at = Math.min(days, season.stops)
  const stops = Array.from({ length: season.stops }, (_, i) => i + 1)
  const sheepX = at === 0 ? xOf(0) - 21 : at % 2 ? 10 : 223
  return (
    <View
      testID="season-road"
      style={{
        marginHorizontal: 12 * u,
        height: (yOf(season.stops) + 52) * u,
        borderRadius: 14 * u,
        backgroundColor: qc.night,
        overflow: 'hidden',
      }}
    >
      <Box x={14} y={12} style={{ right: 14 * u }}>
        <Txt
          size={9.5}
          weight={600}
          color={qc.seasonSub}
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
        style={{ borderRadius: 10 * u, backgroundColor: qc.skyGrid }}
      />
      {stops.map((n) => (
        <Piece
          key={n}
          from={xOf(n - 1)}
          to={xOf(n)}
          y={yOf(n - 1)}
          walked={n <= days}
          odd={n % 2 === 1}
        />
      ))}
      {stops.map((n) => (
        <Stop key={n} n={n} season={season} state={state} onCollect={onCollect} />
      ))}
      <Box testID="season-sheep" x={sheepX} y={yOf(at) - 21} pointerEvents="none">
        <SheepPfp look={look} size={42 * u} />
      </Box>
    </View>
  )
}

/** The stretch between two stops, and the stars beside it. */
function Piece({
  from,
  to,
  y,
  walked,
  odd,
}: {
  from: number
  to: number
  y: number
  walked: boolean
  odd: boolean
}) {
  const u = useDesignScale()
  const d = `M${from} 0C${from} 44 ${to} 34 ${to} ${STEP}`
  return (
    <Box
      x={0}
      y={y}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={275 * u} height={STEP * u} viewBox={`0 0 275 ${STEP}`}>
        <Circle cx={odd ? 236 : 34} cy={16} r={1.8} fill={qc.star} />
        <Circle cx={odd ? 22 : 255} cy={30} r={1.3} fill={qc.star} />
        <Path d={d} stroke={qc.skyGrid} strokeWidth={20} fill="none" />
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

const WORD = { ahead: 'not reached yet', ready: 'ready to collect', got: 'collected' } as const

function Stop({
  n,
  season,
  state,
  onCollect,
}: Props & { n: number; onCollect: (stop: number) => unknown }) {
  const u = useDesignScale()
  const is = stopState(state, n)
  const gift = season.rewards[n - 1],
    words = seasonWords(gift)
  const left = n % 2 === 1
  const x = xOf(n) - NODE / 2
  return (
    <Box x={0} y={yOf(n) - STEP / 2} w={275} h={STEP}>
      <Pressable
        testID={`road-stop-${n}`}
        disabled={is !== 'ready'}
        onPress={() => void onCollect(n)}
        accessibilityRole="button"
        accessibilityLabel={`Stop ${n}, ${words}, ${WORD[is]}`}
        accessibilityState={{ disabled: is !== 'ready' }}
        style={StyleSheet.absoluteFill}
      >
        <Box
          x={x}
          y={(STEP - NODE) / 2}
          w={NODE}
          h={NODE}
          style={[
            styles.middle,
            {
              borderRadius: (NODE / 2) * u,
              borderWidth: 3 * u,
              borderColor: is === 'ready' ? qc.gold : is === 'got' ? qc.green : qc.seasonSub,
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
          <Box x={x + NODE - 15} y={(STEP - NODE) / 2 - 3}>
            <CheckBadge size={18 * u} />
          </Box>
        )}
        <Box
          x={left ? x + NODE + 9 : 14}
          y={0}
          w={left ? 275 - 14 - (x + NODE + 9) : x - 9 - 14}
          h={STEP}
          style={{ justifyContent: 'center', gap: 1 * u }}
        >
          <Txt size={8.5} weight={600} color={qc.seasonSub} style={!left && styles.right}>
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
