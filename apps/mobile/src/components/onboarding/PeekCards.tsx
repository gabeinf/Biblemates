import { View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { DEFAULT_LOOK, SKINS, WOOLS, type SheepLook } from '../../lib/sheepLook'
import { oc } from '../../theme/onboarding'
import { ss } from '../../theme/session'
import { Book, Pray } from '../quests/icons'
import { Box, Txt } from '../quests/parts'
import { SheepAvatar } from '../SheepAvatar'
import { Heart } from '../today/icons'
import { SeedIcon } from '../ui/SeedIcon'

export const CARD_W = 241
export const CARD_H = 312
export const CARD_GAP = 12

/** The three cards of the sneak peek: what a day looks like, who walks it with you, what grows. */
export const PEEK = [
  {
    id: 'path',
    title: 'Three small steps a day',
    body: 'Read a little, pray for someone, show some love. Each step is a short guided lesson with me.',
    say: 'Three small steps a day.',
    mood: 'curious',
  },
  {
    id: 'fire',
    title: 'Your circle, around one fire',
    body: 'Friends light the fire when they show up. Nudge a sleepy friend, pray for each other, cheer the wins.',
    say: 'Walk with friends. They’ll cheer you on.',
    mood: 'happy',
  },
  {
    id: 'pasture',
    title: 'A pasture that grows with you',
    body: 'Every day you show up, seeds turn into sprouts, trees and a little flock. Missing a day never loses it.',
    say: 'And watch your pasture grow.',
    mood: 'excited',
  },
] as const

/** The opening line of the sneak peek, before any card is swiped. */
export const PEEK_INTRO = 'Here’s a sneak peek at what we’ll do each day.'

function Goal({
  color,
  title,
  sub,
  y,
  icon,
}: {
  color: string
  title: string
  sub: string
  y: number
  icon: 'book' | 'pray' | 'heart'
}) {
  const u = useDesignScale()
  return (
    <Box x={10} y={y} w={221} h={42}>
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8 * u,
          paddingLeft: 14 * u,
          paddingRight: 10 * u,
          borderRadius: 12 * u,
          backgroundColor: ss.white,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 9 * u,
            bottom: 9 * u,
            width: 4 * u,
            backgroundColor: color,
            borderTopRightRadius: 4 * u,
            borderBottomRightRadius: 4 * u,
          }}
        />
        <View
          style={{
            width: 26 * u,
            height: 26 * u,
            borderRadius: 9 * u,
            backgroundColor: ss.field,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon === 'book' ? (
            <Book size={17 * u} />
          ) : icon === 'pray' ? (
            <Pray size={17 * u} />
          ) : (
            <Heart size={17 * u} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={10.5} weight={600} color={ss.ink}>
            {title}
          </Txt>
          <Txt size={8} weight={500} color={oc.cardPathSub}>
            {sub}
          </Txt>
        </View>
        <Txt size={9.5} weight={600} color={ss.muted}>
          5
        </Txt>
        <SeedIcon size={11 * u} />
      </View>
    </Box>
  )
}

function PathArt() {
  return (
    <View style={{ flex: 1, backgroundColor: oc.cardPath }}>
      <Box x={10} y={8}>
        <Txt size={11} weight={700} color={ss.white}>
          Today’s Path
        </Txt>
      </Box>
      <Goal color={oc.goalRead} title="Read Psalm 23" sub="Morning · 3 min" y={32} icon="book" />
      <Goal color={oc.goalPray} title="Pray for a friend" sub="Midday · 1 min" y={78} icon="pray" />
      <Goal color={oc.goalLove} title="Show love" sub="Evening" y={124} icon="heart" />
    </View>
  )
}

const FRIENDS: SheepLook[] = [0, 1, 2, 3].map((i) => ({
  ...DEFAULT_LOOK,
  name: ['Ana', 'Ben', 'Joy', 'Sam'][i],
  wool: WOOLS[i % WOOLS.length].id,
  skin: SKINS[i % SKINS.length].id,
  lashes: i % 2 === 0,
}))

function FireArt() {
  const u = useDesignScale()
  return (
    <View style={{ flex: 1 }}>
      <LinearGradient
        colors={[oc.duskTop, oc.duskMid, oc.duskBottom]}
        locations={[0, 0.6, 1]}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
      <Svg
        width={CARD_W * u}
        height={170 * u}
        viewBox="0 0 241 170"
        style={{ position: 'absolute' }}
      >
        <Path d="M0 120Q60 98 120 114T241 106V170H0Z" fill={oc.duskHill} />
        <G transform="translate(120 138)">
          <Ellipse cy={4} rx={22} ry={5} fill={oc.shadowDeep} />
          <Path
            d="M0-40C4-26 16-22 16-10a16 16 0 0 1-32 0c0-8 4-12 8-16 1 5 3 7 5 8C-3-24-5-32 0-40z"
            fill={oc.flame}
          />
          <Path
            d="M0-24C2-17 9-14 9-6a9 9 0 0 1-18 0c0-5 3-7 5-10 .5 3 1 4 2 4.5C-1-14-2-18 0-24z"
            fill={oc.flameCore}
          />
        </G>
        <G fill={oc.star}>
          <Circle cx={30} cy={22} r={1.6} />
          <Circle cx={196} cy={30} r={1.8} />
          <Circle cx={150} cy={14} r={1.4} />
        </G>
      </Svg>
      <Box
        x={0}
        y={50}
        w={CARD_W}
        style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 * u }}
      >
        {FRIENDS.map((f) => (
          <View
            key={f.name}
            style={{
              width: 34 * u,
              height: 34 * u,
              borderRadius: 34 * u,
              borderWidth: 2.5 * u,
              borderColor: oc.goalRead,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: ss.white,
            }}
          >
            <SheepAvatar look={f} size={26 * u} />
          </View>
        ))}
      </Box>
    </View>
  )
}

function PastureArt() {
  const u = useDesignScale()
  return (
    <Svg width={CARD_W * u} height={170 * u} viewBox="0 0 241 170">
      <Rect width={241} height={170} fill={oc.daySky} />
      <Circle cx={196} cy={34} r={16} fill={oc.sun} />
      <Path d="M-10 100Q60 80 120 96T250 88V170H-10Z" fill={oc.hillMid} />
      <Path d="M-10 126Q80 108 160 124T250 116V170H-10Z" fill={oc.hillNear} />
      <G fill="none" stroke={oc.stem} strokeWidth={3.5} strokeLinecap="round">
        <Path d="M56 140v-14M110 148v-26M168 140v-18" />
      </G>
      <G fill={oc.leaf} stroke={oc.stem} strokeWidth={2.2} strokeLinejoin="round">
        <Path d="M56 126q-12-2-12-12 10 0 12 12zM56 126q12-2 12-12-10 0-12 12z" />
        <Path d="M110 122q-16-2-16-16 14 0 16 16zM110 122q16-2 16-16-14 0-16 16z" />
        <Path d="M168 122q-12-2-12-12 10 0 12 12z" />
      </G>
      <Circle cx={110} cy={100} r={5} fill={oc.bud} />
    </Svg>
  )
}

/** One card of the deck: its art on top, then the title and a line about it. */
export function PeekCard({ i }: { i: 0 | 1 | 2 }) {
  const u = useDesignScale()
  const c = PEEK[i]
  return (
    <View
      testID={`peek-card-${c.id}`}
      style={{
        width: CARD_W * u,
        height: CARD_H * u,
        borderRadius: 20 * u,
        backgroundColor: ss.white,
        overflow: 'hidden',
      }}
    >
      <View style={{ height: 170 * u }}>
        {i === 0 ? <PathArt /> : i === 1 ? <FireArt /> : <PastureArt />}
      </View>
      <View style={{ paddingHorizontal: 14 * u, paddingTop: 12 * u, gap: 4 * u }}>
        <Txt size={14} weight={700} color={ss.ink}>
          {c.title}
        </Txt>
        <Txt size={10.5} weight={500} lineHeight={14} color={ss.muted}>
          {c.body}
        </Txt>
      </View>
    </View>
  )
}
