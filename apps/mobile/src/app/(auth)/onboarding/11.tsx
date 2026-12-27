/**
 * 11 · Join with a code. A valid-looking code is looked up (read-only, signed out) and the circle shown as a green chip;
 * only a found circle can be joined. A wrong code says so in words, never a blank screen.
 * See docs/specs/onboarding.md → "11 · Join with a code".
 */
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { CircleChip, Field, Label } from '../../../components/onboarding/kit'
import { Say, SheepSays } from '../../../components/onboarding/Say'
import { BackChevron, Screen } from '../../../components/onboarding/Screen'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Txt } from '../../../components/quests/parts'
import { DockButton } from '../../../components/session/parts'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import {
  CIRCLE_CLOSED,
  CIRCLE_FULL,
  CODE_REPLACED,
  extractInviteCode,
  isInviteCode,
  MAX_CIRCLE,
} from '../../../lib/invite-code'
import { getDraft, updateDraft } from '../../../lib/onboarding-draft'
import { stepHref } from '../../../lib/onboarding-flow'
import { previewCircle } from '../../../services/circles'
import { oc } from '../../../theme/onboarding'
import { ss } from '../../../theme/session'

export type Lookup =
  | { state: 'idle' }
  | { state: 'looking' }
  | { state: 'found'; name: string; members: number }
  | { state: 'missing' }
  /** The server says why this code leads nowhere. */
  | { state: 'refused'; why: string }
  | { state: 'error' }

export const sheepCount = (n: number) => `${n} sheep`

const LOOKUP_DELAY_MS = 350

export default function JoinWithCode() {
  const u = useDesignScale()
  const router = useRouter()
  const { goNext, goBack } = useOnboardingNav()
  const params = useLocalSearchParams<{ code?: string }>()
  const [code, setCode] = useState(() => {
    // A link that opens the app here (…/onboarding/11?code=…) wins over a code typed earlier.
    const fromLink = typeof params.code === 'string' ? extractInviteCode(params.code) : null
    return fromLink ?? getDraft().inviteCode ?? ''
  })
  // The answer for one code; an answer for any other code is stale.
  const [answer, setAnswer] = useState<{ code: string; result: Lookup } | null>(null)
  const valid = isInviteCode(code)
  const lookup: Lookup = !valid ? { state: 'idle' } : answer?.code === code ? answer.result : { state: 'looking' }

  useEffect(() => {
    if (!valid) return
    let live = true
    const t = setTimeout(() => {
      previewCircle(code)
        .then((c) => live && setAnswer({ code, result: c ? { state: 'found', ...c } : { state: 'missing' } }))
        .catch((e: Error) => {
          if (!live) return
          const why = [CIRCLE_CLOSED, CODE_REPLACED].find((w) => w === e.message)
          setAnswer({ code, result: why ? { state: 'refused', why } : { state: 'error' } })
        })
    }, LOOKUP_DELAY_MS)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [code, valid])

  const full = lookup.state === 'found' && lookup.members >= MAX_CIRCLE
  /** Nothing is wrong with the code, but nobody can come in: starting one's own is the way on. */
  const shut = full || (lookup.state === 'refused' && lookup.why === CIRCLE_CLOSED)
  const found = lookup.state === 'found' && !full ? lookup : null
  /** Over to the other path: this step is not on it, so the draft is changed first and step 9 opened from here. */
  const startOwn = () => {
    updateDraft({ path: 'create', inviteCode: undefined, circleName: undefined })
    router.push(stepHref(9))
  }
  const line = found
    ? 'Found it! Looks like a lovely flock.'
    : 'Got a code from a friend? Pop it in, baa.'
  const message =
    lookup.state === 'missing'
      ? 'We couldn’t find a circle with that code. Check it and try again.'
      : lookup.state === 'error'
        ? 'We couldn’t check that code right now. Check your connection and try again.'
        : lookup.state === 'refused'
          ? lookup.why
        : full
          ? CIRCLE_FULL
          : null

  return (
    <Screen haveAccount
      keyboard
      gap={14}
      header={<BackChevron onPress={goBack} />}
      footer={
        shut ? (
          <DockButton testID="start-own" label="Start your own" ready onPress={startOwn} />
        ) : (
          <DockButton
            testID="join"
            label="Join circle"
            ready={!!found}
            onPress={() => found && goNext({ inviteCode: code, circleName: found.name, path: 'join' })}
          />
        )
      }
    >
      <SheepSays sheep={<Sheep size={92} mood={found ? 'excited' : 'curious'} />}>
        <Say line={line} />
      </SheepSays>
      <View style={{ gap: 6 * u }}>
        <Label>INVITE CODE</Label>
        <Field
          mono
          testID="invite-code"
          accessibilityLabel="Invite code"
          value={code}
          onChangeText={(t) => setCode((extractInviteCode(t) ?? t).toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 10))}
          maxLength={40}
          placeholder="4F9K2A"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          returnKeyType="go"
        />
      </View>
      <Txt size={11.5} weight={500} lineHeight={15} color={oc.sub}>
        It’s six to ten letters and numbers. Ask the friend who invited you.
      </Txt>
      {found ? (
        <CircleChip testID="found" initial={found.name}>
          <Txt size={11.5} weight={700} color={oc.chipGreenInk}>
            Found: {found.name} · {sheepCount(found.members)}
          </Txt>
        </CircleChip>
      ) : null}
      {message ? (
        <Txt testID="lookup-error" size={11.5} weight={600} lineHeight={15} color={ss.no} accessibilityLiveRegion="polite">
          {message}
        </Txt>
      ) : null}
    </Screen>
  )
}
