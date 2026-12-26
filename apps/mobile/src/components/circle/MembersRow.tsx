import { Pressable, View } from 'react-native'
import Animated, { LinearTransition } from 'react-native-reanimated'
import { useDesignScale } from '../../hooks/use-design-scale'
import {
  linesOf,
  PER_LINE,
  rowPitch,
  seatWords,
  type CircleNow,
  type SeatOf,
} from '../../lib/circle-people'
import { cc } from '../../theme/circle'
import { DEFAULT_LOOK, type SheepLook } from '../../lib/sheepLook'
import { Rise, Txt } from '../quests/parts'
import { SheepPfp } from '../SheepPfp'
import { Tick } from './parts'

/**
 * The members row, centred, at most six on a line: whoever is in wears a gold ring and a green tick, whoever sleeps a gray ring
 * and a "z", paler while resting. A sleeping friend you already nudged today reads "Nudged" and can't be pressed again.
 */
export function MembersRow({
  now,
  nudged,
  onPress,
  looks,
  gap = 10,
  byStudy = false,
}: {
  now: CircleNow
  /** Who the player has nudged today. */
  nudged: (id: string) => boolean
  onPress: (s: SeatOf) => void
  looks?: Readonly<Record<string, SheepLook>>
  /** Reference px above the row. */
  gap?: number
  /** The fire lights by studying, not by a tap. */
  byStudy?: boolean
}) {
  const u = useDesignScale()
  const pitch = rowPitch(now.seats.length)
  return (
    <Rise
      index={3}
      testID="members-row"
      style={{
        minHeight: 56 * u,
        marginTop: gap * u,
        gap: 8 * u,
      }}
    >
      {linesOf(now.seats).map((line, l) => (
        <View key={l} style={{ flexDirection: 'row', justifyContent: 'center' }}>
          {line.map((s, at) => {
            const i = l * PER_LINE + at
            const lit = s.state === 'in'
            const sent = !lit && !s.you && nudged(s.id)
            return (
              // someone comes or goes: the others slide to their new places
              <Animated.View
                key={s.id}
                layout={LinearTransition.duration(300)}
                style={{ width: pitch * u }}
              >
                <Pressable
                  testID={`member-${i}`}
                  onPress={() => onPress(s)}
                  disabled={sent}
                  accessibilityRole="button"
                  accessibilityLabel={seatWords(s, sent, byStudy)}
                  accessibilityState={{ selected: lit, disabled: sent }}
                  style={{ alignItems: 'center', gap: 3 * u }}
                >
                  <View testID={`member-${i}-av`} style={{ width: 36 * u, height: 36 * u }}>
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: -2.5 * u,
                        top: -2.5 * u,
                        width: 41 * u,
                        height: 41 * u,
                        borderRadius: 99,
                        backgroundColor: lit ? cc.ring : cc.ringAsleep,
                      }}
                    />
                    <View style={{ opacity: lit ? 1 : s.state === 'open' ? 0.85 : 0.6 }}>
                      <SheepPfp look={looks?.[s.id] ?? DEFAULT_LOOK} size={36 * u} name={s.label} />
                    </View>
                    {lit ? (
                      <View
                        style={{
                          position: 'absolute',
                          right: -3 * u,
                          bottom: -3 * u,
                          width: 14 * u,
                          height: 14 * u,
                          borderRadius: 99,
                          backgroundColor: cc.tick,
                          borderWidth: 2 * u,
                          borderColor: cc.panel,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Tick size={8 * u} />
                      </View>
                    ) : (
                      <View
                        style={{
                          position: 'absolute',
                          right: -3 * u,
                          top: -4 * u,
                          width: 13 * u,
                          height: 13 * u,
                          borderRadius: 99,
                          backgroundColor: cc.zBadge,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Txt
                          size={8}
                          weight={700}
                          color={cc.white}
                          lineHeight={13}
                          importantForAccessibility="no"
                        >
                          z
                        </Txt>
                      </View>
                    )}
                  </View>
                  <Txt
                    testID={`member-${i}-name`}
                    size={8.5}
                    weight={sent ? 700 : 600}
                    color={sent ? cc.nudgeSent : cc.name}
                    numberOfLines={1}
                    style={{ width: (pitch - 2) * u, textAlign: 'center' }}
                  >
                    {sent ? 'Nudged' : s.label}
                  </Txt>
                </Pressable>
              </Animated.View>
            )
          })}
        </View>
      ))}
    </Rise>
  )
}
