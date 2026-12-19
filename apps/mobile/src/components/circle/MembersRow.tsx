import { Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { firstName, type TonightMember } from '../../lib/circle-fire'
import { MEMBER_TINTS } from '../../lib/sheep-tint'
import { cc } from '../../theme/circle'
import { Box, Txt } from '../quests/parts'
import { SheepHead, Tick } from './parts'

/** The lab's head tints by member position (You 0, Rachel 2, Gideon 1, Naomi 4, Ezra 3, Lydia 0); members have no stored tint. */
const TINT_ORDER = [0, 2, 1, 4, 3, 0] as const
export const memberTint = (index: number) => MEMBER_TINTS[TINT_ORDER[index % TINT_ORDER.length]]

/** The members row: lit shepherds wear a gold ring and a green tick, sleeping ones a gray ring and a "z". */
export function MembersRow({
  members,
  youId,
  onPress,
}: {
  members: readonly TonightMember[]
  youId: string
  onPress: (m: TonightMember) => void
}) {
  const u = useDesignScale()
  return (
    <Box
      x={12}
      y={320}
      w={275}
      h={56}
      rise={3}
      testID="members-row"
      style={{ flexDirection: 'row', justifyContent: 'space-between' }}
    >
      {members.map((m, i) => {
        const you = m.userId === youId
        const name = you ? 'You' : firstName(m.displayName)
        const label = m.lit
          ? `${name}, lit the fire`
          : you
            ? 'You, asleep. Light the fire'
            : `${name}, asleep. Send a bleat`
        return (
          <Pressable
            key={m.userId}
            testID={`member-${i}`}
            onPress={() => onPress(m)}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: m.lit }}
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
                <SheepHead
                  size={26 * u}
                  tint={m.lit ? memberTint(i) : [...memberTint(i), { grayscale: 0.8 }]}
                />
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
              size={8.5}
              weight={600}
              color={cc.name}
              numberOfLines={1}
            >
              {name}
            </Txt>
          </Pressable>
        )
      })}
    </Box>
  )
}
