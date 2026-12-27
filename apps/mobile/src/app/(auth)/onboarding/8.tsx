/**
 * 8 · Circle fork. Start a circle or join one with a code; the card tapped sets `path` and moves on.
 * See docs/specs/onboarding.md → "8 · Circle fork".
 */
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { Meadow } from '../../../components/onboarding/Meadow'
import { BackChevron, Headline, Screen, useVScale } from '../../../components/onboarding/Screen'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Txt } from '../../../components/quests/parts'
import { Plate, WEB_NO_SELECT } from '../../../components/session/parts'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { oc } from '../../../theme/onboarding'
import { ss } from '../../../theme/session'
import { sc } from '../../../theme/study'

function Card({
  testID,
  title,
  body,
  icon,
  tint,
  primary,
  onPress,
}: {
  testID: string
  title: string
  body: string
  icon: ReactNode
  tint: string
  primary?: boolean
  onPress: () => void
}) {
  const u = useDesignScale()
  return (
    <Plate radius={20} lift={4} edge={primary ? sc.greenEdge : oc.fieldEdge}>
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={{
          minHeight: 104 * u,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14 * u,
          padding: 14 * u,
          borderWidth: 2.5,
          borderColor: primary ? sc.green : oc.field,
          borderRadius: 20 * u,
          ...WEB_NO_SELECT,
        }}
      >
        <View style={{ width: 62 * u, height: 62 * u, borderRadius: 18 * u, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
          {icon}
        </View>
        <View style={{ flex: 1, gap: 3 * u }}>
          <Txt size={15.5} weight="800upright" color={oc.ink}>
            {title}
          </Txt>
          <Txt size={10.5} weight={500} lineHeight={14} color={oc.sub}>
            {body}
          </Txt>
        </View>
      </Pressable>
    </Plate>
  )
}

export default function CircleFork() {
  const u = useDesignScale()
  const v = useVScale()
  const { goNext, goBack } = useOnboardingNav()
  return (
    <Screen haveAccount bg={<Meadow />} header={<BackChevron onPress={goBack} />} gap={14}>
      <View style={{ alignItems: 'center' }}>
        <Sheep size={116 * v} mood="encouraging" />
      </View>
      <Headline title="Reading is better together" sub="A circle is you and a few friends on the same plan, cheering each other on." size={19} />
      <Card
        testID="start-circle"
        title="Start a circle"
        body="Name it, invite your friends, and read together."
        tint={oc.tintGreen}
        primary
        onPress={() => goNext({ path: 'create' })}
        icon={
          <Svg width={34 * u} height={34 * u} viewBox="0 0 24 24" fill="none" stroke={oc.inkGreen} strokeWidth={2.4} strokeLinecap="round">
            <Circle cx={12} cy={12} r={8.5} />
            <Path d="M12 8v8M8 12h8" />
          </Svg>
        }
      />
      <Card
        testID="join-circle"
        title="Join with a code"
        body="A friend sent you an invite code? Pop it in."
        tint={oc.tintGold}
        onPress={() => goNext({ path: 'join' })}
        icon={
          <Svg width={34 * u} height={34 * u} viewBox="0 0 24 24" fill="none" stroke={oc.inkGold} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <Rect x={3.5} y={9} width={17} height={10} rx={2.5} />
            <Path d="M8 9V7a4 4 0 018 0v2" />
          </Svg>
        }
      />
      <Txt size={11} weight={600} color={ss.muted} style={{ textAlign: 'center' }}>
        You can always change circles later.
      </Txt>
    </Screen>
  )
}
