/**
 * 10 · Invite friends (create path). The OS contacts permission is asked only when "Allow contacts" is tapped. Names
 * and the first phone number live in memory; up to 10 can be picked. Denied or unavailable: a note and a share-link path.
 * See docs/specs/onboarding.md → "10 · Invite friends".
 */
import { useState } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import type { OnboardingFriend } from '@biblemates/shared'
import { Initial } from '../../../components/onboarding/kit'
import { BackChevron, Headline, Screen } from '../../../components/onboarding/Screen'
import { Txt } from '../../../components/quests/parts'
import { DockButton, Plate, TextLink, WEB_NO_SELECT } from '../../../components/session/parts'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { MAX_FRIENDS, loadContacts, toggleFriend } from '../../../lib/contacts'
import { getDraft } from '../../../lib/onboarding-draft'
import { oc } from '../../../theme/onboarding'
import { ss } from '../../../theme/session'
import { sc } from '../../../theme/study'

type Phase = 'ask' | 'loading' | 'list' | 'denied'

function Row({ friend, on, onPress }: { friend: OnboardingFriend; on: boolean; onPress: () => void }) {
  const u = useDesignScale()
  return (
    <Pressable
      testID={`friend-${friend.id}`}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={friend.name}
      accessibilityState={{ checked: on }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10 * u,
        minHeight: 50 * u,
        borderRadius: 14 * u,
        backgroundColor: ss.white,
        paddingHorizontal: 12 * u,
        marginBottom: 7 * u,
        ...WEB_NO_SELECT,
      }}
    >
      <Initial name={friend.name} />
      <View style={{ flex: 1 }}>
        <Txt size={12} weight={700} color={oc.ink} numberOfLines={1}>
          {friend.name}
        </Txt>
        {friend.phone ? (
          <Txt size={9.5} weight={500} color={ss.muted} numberOfLines={1}>
            {friend.phone}
          </Txt>
        ) : null}
      </View>
      <View
        style={{
          width: 22 * u,
          height: 22 * u,
          borderRadius: 22 * u,
          borderWidth: 2.5,
          borderColor: on ? sc.green : oc.chipEdge,
          backgroundColor: on ? sc.green : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {on ? (
          <Svg width={12 * u} height={12 * u} viewBox="0 0 24 24" fill="none">
            <Path d="M5 12.5l4.5 4.5L19 7" stroke={ss.white} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        ) : null}
      </View>
    </Pressable>
  )
}

export default function InviteFriends() {
  const u = useDesignScale()
  const { goNext, goBack } = useOnboardingNav()
  const [phase, setPhase] = useState<Phase>('ask')
  const [all, setAll] = useState<OnboardingFriend[]>([])
  const [picked, setPicked] = useState<OnboardingFriend[]>(() => getDraft().friends ?? [])
  const n = picked.length

  const allow = async () => {
    setPhase('loading')
    const r = await loadContacts()
    if (r.status === 'granted') {
      setAll(r.friends)
      setPhase('list')
    } else setPhase('denied')
  }

  const footer =
    phase === 'denied' ? (
      <DockButton testID="share-instead" label="Share a link instead" ready onPress={() => goNext({ friends: [] })} />
    ) : (
      <>
        <DockButton
          testID="continue"
          label={n ? `Continue with ${n} friend${n > 1 ? 's' : ''}` : 'Continue'}
          ready={n > 0}
          onPress={() => goNext({ friends: picked })}
        />
        {n ? null : (
          <View style={{ alignItems: 'center' }}>
            <TextLink testID="skip" label="Skip for now" size={11} color={oc.sub} onPress={() => goNext({ friends: [] })} />
          </View>
        )}
      </>
    )

  const head = (
    <View style={{ gap: 14 * u, paddingBottom: 14 * u }}>
      <Headline
        title="Invite your friends"
        sub={`Circles work best with two or more. We’ll send your invites as soon as your circle is made. Pick up to ${MAX_FRIENDS}.`}
      />
      {phase === 'list' ? null : (
        <Plate radius={18} lift={3} edge={oc.fieldEdge}>
          <View style={{ alignItems: 'center', gap: 10 * u, padding: 18 * u }}>
            <View style={{ width: 68 * u, height: 68 * u, borderRadius: 20 * u, backgroundColor: oc.tintBlue, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={38 * u} height={38 * u} viewBox="0 0 24 24" fill="none" stroke={oc.inkBlue} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx={12} cy={9} r={3.6} />
                <Path d="M5 20c.8-3.6 3.6-5.4 7-5.4s6.2 1.8 7 5.4" />
              </Svg>
            </View>
            <Txt size={15} weight="800upright" color={oc.ink} style={{ textAlign: 'center' }}>
              Find friends in your contacts
            </Txt>
            <Txt size={10.5} weight={500} lineHeight={14} color={oc.sub} style={{ textAlign: 'center' }}>
              We only read names to help you pick. Nothing is uploaded or saved, and nobody is messaged without your tap.
            </Txt>
            {phase === 'denied' ? (
              <Txt testID="contacts-denied" size={11} weight={600} lineHeight={15} color={oc.sub} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
                We can’t reach your contacts. No problem: you can share your circle’s link instead.
              </Txt>
            ) : (
              <Pressable
                testID="allow-contacts"
                onPress={allow}
                disabled={phase === 'loading'}
                accessibilityRole="button"
                accessibilityLabel="Allow contacts"
                style={{
                  alignSelf: 'stretch',
                  height: 42 * u,
                  borderRadius: 13 * u,
                  backgroundColor: sc.green,
                  borderBottomWidth: 3 * u,
                  borderBottomColor: sc.greenEdge,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: phase === 'loading' ? 0.6 : 1,
                  ...WEB_NO_SELECT,
                }}
              >
                <Txt size={12.5} weight={700} color={ss.white}>
                  {phase === 'loading' ? 'Opening your contacts…' : 'Allow contacts'}
                </Txt>
              </Pressable>
            )}
          </View>
        </Plate>
      )}
    </View>
  )

  return (
    <Screen haveAccount header={<BackChevron onPress={goBack} />} scroll={false} footer={footer}>
      {phase === 'list' ? (
        <FlatList
          style={{ flex: 1 }}
          data={all}
          keyExtractor={(f) => f.id}
          ListHeaderComponent={head}
          ListEmptyComponent={
            <Txt size={11.5} weight={600} color={oc.sub} style={{ textAlign: 'center' }}>
              No contacts with a name were found. You can share a link instead.
            </Txt>
          }
          renderItem={({ item }) => (
            <Row
              friend={item}
              on={picked.some((f) => f.id === item.id)}
              onPress={() => setPicked((p) => toggleFriend(p, item))}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        head
      )}
    </Screen>
  )
}
