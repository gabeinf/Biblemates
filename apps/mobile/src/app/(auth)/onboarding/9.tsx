/**
 * 9 · Name your circle (create path). A name (24 max, required) with four suggestions, and 3, 5 or 7 days a week.
 * See docs/specs/onboarding.md → "9 · Name your circle".
 */
import { useState } from 'react'
import { View } from 'react-native'
import { Field, Label, Segmented, Tag } from '../../../components/onboarding/kit'
import { Say, SheepSays } from '../../../components/onboarding/Say'
import { BackChevron, Screen } from '../../../components/onboarding/Screen'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Txt } from '../../../components/quests/parts'
import { DockButton } from '../../../components/session/parts'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { CIRCLE_NAME_MAX, CIRCLE_SUGGESTIONS, DAYS_OPTIONS } from '../../../lib/onboarding-circle'
import { DEFAULT_DAYS } from '../../../lib/onboarding-signup'
import { getDraft } from '../../../lib/onboarding-draft'
import type { SheepMood } from '../../../lib/rive-contract'
import { oc } from '../../../theme/onboarding'

export default function NameCircle() {
  const u = useDesignScale()
  const { goNext, goBack } = useOnboardingNav()
  const [name, setName] = useState(() => getDraft().circleName ?? '')
  const [days, setDays] = useState<3 | 5 | 7>(() => getDraft().daysPerWeek ?? DEFAULT_DAYS)
  const [mood, setMood] = useState<SheepMood>('curious')
  const ready = name.trim().length > 0

  return (
    <Screen haveAccount
      keyboard
      gap={14}
      header={<BackChevron onPress={goBack} />}
      footer={
        <DockButton
          testID="next"
          label="Next"
          ready={ready}
          onPress={() => goNext({ circleName: name.trim(), daysPerWeek: days })}
        />
      }
    >
      <SheepSays sheep={<Sheep size={92} mood={mood} />}>
        <Say line="Every flock needs a name. What’s yours?" />
      </SheepSays>
      <View style={{ gap: 6 * u }}>
        <Label>CIRCLE NAME</Label>
        <Field
          testID="circle-name"
          accessibilityLabel="Circle name"
          value={name}
          onChangeText={(t) => setName(t.slice(0, CIRCLE_NAME_MAX))}
          maxLength={CIRCLE_NAME_MAX}
          placeholder="The Sunday Crew"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * u, marginTop: 4 * u }}>
          {CIRCLE_SUGGESTIONS.map((t) => (
            <Tag
              key={t}
              label={t}
              onPress={() => {
                setName(t)
                setMood('happy')
              }}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: 6 * u }}>
        <Label>DAYS A WEEK</Label>
        <Segmented label="Days a week" options={DAYS_OPTIONS} value={days} onChange={setDays} />
      </View>
      <Txt size={11.5} weight={500} lineHeight={15} color={oc.sub}>
        Pick what feels doable. A small, steady rhythm beats a big one that fades.
      </Txt>
    </Screen>
  )
}
