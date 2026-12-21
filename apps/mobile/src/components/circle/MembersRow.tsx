import { Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { firstName, type TonightMember } from '../../lib/circle-fire'
import { MEMBER_TINTS, TINT_ORDER } from '../../lib/sheep-tint'
import { cc } from '../../theme/circle'
import { Box, Txt } from '../quests/parts'
import { SheepAvatar } from '../SheepAvatar'
import type { SheepLook } from '../../lib/sheepLook'
import { SheepHead, Tick } from './parts'

export const memberTint = (index: number) => MEMBER_TINTS[TINT_ORDER[index % TINT_ORDER.length]]

/**
 * The members row, centred (gap 5 at six, 14 below): lit shepherds wear a gold ring and a green tick, sleeping ones a
 * gray ring and a "z". A sleeping friend you already nudged tonight reads "Nudge sent" and can't be pressed again.
 */
export function MembersRow({
  members,
  youId,
  onPress,
  looks,
}: {
  members: readonly TonightMember[]
  youId: string
  onPress: (m: TonightMember) => void
  looks?: Readonly<Record<string, SheepLook>>
}) {
  const u = useDesignScale()
  return (
    <Box
      x={0}
      y={320}
      w={299}
      h={56}
      rise={3}
      testID="members-row"
      style={{
        flexDirection: 'row',
        justifyContent: 'center',
        gap: (members.length < 6 ? 14 : 5) * u,
      }}
    >
      {members.map((m, i) => {
        const you = m.userId === youId
        const name = you ? 'You' : firstName(m.displayName)
        const sent = !m.lit && !you && m.nudged
        const label = m.lit
          ? `${name}, lit the fire`
          : you
            ? 'You, asleep. Light the fire'
            : sent
              ? `${name}, nudge sent`
              : `${name}, asleep. Send a nudge`
        return (
          <Pressable
            key={m.userId}
            testID={`member-${i}`}
            onPress={() => onPress(m)}
            disabled={sent}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: m.lit, disabled: sent }}
            style={{ width: 41 * u, alignItems: 'center', gap: 3 * u }}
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
                  backgroundColor: m.lit ? cc.ring : cc.ringAsleep,
                }}
              />
              <View
                style={{
                  width: 36 * u,
                  height: 36 * u,
                  borderRadius: 99,
                  backgroundColor: cc.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: m.lit ? 1 : 0.85,
                }}
              >
                {looks?.[m.userId] ? (
                  <SheepAvatar look={looks[m.userId]} size={30 * u} />
                ) : (
                  <SheepHead
                    size={26 * u}
                    tint={m.lit ? memberTint(i) : [...memberTint(i), { grayscale: 0.8 }]}
                  />
                )}
              </View>
              {m.lit ? (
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
              size={sent ? 8 : 8.5}
              weight={sent ? 700 : 600}
              color={sent ? cc.nudgeSent : cc.name}
              numberOfLines={1}
              // wider than the 41-wide column (and centred) so "Nudge sent" is not cut at six members
              style={{ width: 60 * u, textAlign: 'center' }}
            >
              {sent ? 'Nudge sent' : name}
            </Txt>
          </Pressable>
        )
      })}
    </Box>
  )
}
