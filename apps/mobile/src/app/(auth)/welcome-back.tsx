/**
 * Logged in to an account that already plays: their own sheep and circle. Nothing from onboarding is written to it.
 */
import { useCallback, useEffect, useState } from 'react'
import { BackHandler, View } from 'react-native'
import { useRouter } from 'expo-router'
import { CircleChip } from '../../components/onboarding/kit'
import { FormError } from '../../components/onboarding'
import { Headline, Screen } from '../../components/onboarding/Screen'
import { Txt } from '../../components/quests/parts'
import { DockButton, TextLink } from '../../components/session/parts'
import { SheepPfp } from '../../components/SheepPfp'
import { useDesignScale } from '../../hooks/use-design-scale'
import { forgetDraftLook } from '../../lib/look-store'
import { clearDraft, getDraft } from '../../lib/onboarding-draft'
import { stepHref } from '../../lib/onboarding-flow'
import { setOnboardingTail } from '../../lib/onboarding-tail'
import { DEFAULT_LOOK, type SheepLook } from '../../lib/sheepLook'
import { storedUserId, supabase } from '../../lib/supabase'
import { getMyCircle } from '../../services/circles'
import { fetchMyLook } from '../../services/sheep-look'
import { oc } from '../../theme/onboarding'

export default function WelcomeBack() {
  const u = useDesignScale()
  const router = useRouter()
  const [look, setLook] = useState<SheepLook | null>(null)
  const [name, setName] = useState<string | null>(null)
  const [circle, setCircle] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)

  // Each one shows when it arrives; offline, "Continue" still works.
  useEffect(() => {
    const id = storedUserId()
    if (!id) return
    let live = true
    const quiet = (e: unknown) => console.warn('welcome back', e)
    fetchMyLook(id)
      .then((l) => live && setLook(l ?? DEFAULT_LOOK))
      .catch(quiet)
    getMyCircle(id)
      .then((c) => live && setCircle(c?.name ?? null))
      .catch(quiet)
    void supabase
      .from('profiles')
      .select('display_name')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => live && setName(data?.display_name ?? null), quiet)
    return () => void (live = false)
  }, [])

  const carryOn = useCallback(() => {
    clearDraft()
    forgetDraftLook()
    router.replace('/today')
    setOnboardingTail(false)
  }, [router])

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (carryOn(), true))
    return () => sub.remove()
  }, [carryOn])

  /** Signs out of this device only and keeps the draft, so the new account gets it. */
  const another = async () => {
    if (leaving) return
    setLeaving(true)
    setError(null)
    const { error: e } = await supabase.auth.signOut({ scope: 'local' })
    // Offline the library drops the session and still reports an error: that is signed out.
    if (e && storedUserId()) {
      setLeaving(false)
      return setError('We couldn’t sign you out. Check your connection and try again.')
    }
    setOnboardingTail(false)
    router.replace(getDraft().path ? stepHref(12) : '/')
  }

  return (
    <Screen
      gap={14}
      footer={
        <>
          <DockButton testID="continue" label="Continue" ready={!leaving} onPress={carryOn} />
          <View style={{ alignItems: 'center' }}>
            <TextLink testID="new-account" label="Make a new account instead" size={11} color={oc.sub} onPress={another} />
          </View>
        </>
      }
    >
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 * u }}>
        <View style={{ width: 130 * u, height: 130 * u }}>{look ? <SheepPfp look={look} size={130 * u} /> : null}</View>
        <Headline title={name ? `Welcome back, ${name}.` : 'Welcome back.'} />
        {circle ? (
          <CircleChip testID="circle-chip" initial={circle}>
            <Txt size={11.5} weight="800upright" color={oc.chipGreenInk}>
              {circle}
            </Txt>
          </CircleChip>
        ) : null}
        <FormError message={error} />
      </View>
    </Screen>
  )
}
