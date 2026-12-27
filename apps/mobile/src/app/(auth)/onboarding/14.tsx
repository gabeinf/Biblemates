/**
 * 14 · Free trial. The paywall between sign-up and the app: no close button; the app opens once a trial has started or a
 * purchase went through. Price, trial length and dates come from the store package. Without a RevenueCat key, or when the
 * store cannot be reached (after one retry), it lets the player in. See docs/specs/onboarding.md → "14 · Free trial".
 */
import { useCallback, useEffect, useState } from 'react'
import { Linking, View } from 'react-native'
import { useRouter } from 'expo-router'
import Svg, { Path } from 'react-native-svg'
import { Meadow } from '../../../components/onboarding/Meadow'
import { Headline, Screen, useVScale } from '../../../components/onboarding/Screen'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Txt } from '../../../components/quests/parts'
import { DockButton, Plate, TextLink } from '../../../components/session/parts'
import { useAuthContext } from '../../../hooks/use-auth-context'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useHelp } from '../../../hooks/use-help'
import { track } from '../../../lib/analytics'
import { clearDraft } from '../../../lib/onboarding-draft'
import { setOnboardingTail } from '../../../lib/onboarding-tail'
import { planViews, shortDate, type PlanView } from '../../../lib/paywall'
import { loadTrialOffer, privacyUrl, purchase, restore, termsUrl, type TrialOffer } from '../../../lib/purchases'
import { getWelcome } from '../../../lib/welcome-store'
import { oc } from '../../../theme/onboarding'
import { ss } from '../../../theme/session'
import { sc } from '../../../theme/study'

const BENEFITS = [
  'Guided sessions and reading plans',
  'Circles, nudges and streaks',
  'Grow your pasture, style your sheep',
]

type View_ = { state: 'loading' } | { state: 'failed' } | TrialOffer

function Check() {
  const u = useDesignScale()
  return (
    <View style={{ width: 22 * u, height: 22 * u, borderRadius: 22 * u, backgroundColor: sc.green, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={12 * u} height={12 * u} viewBox="0 0 24 24" fill="none">
        <Path d="M5 12.5l4.5 4.5L19 7" stroke={ss.white} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  )
}

function Timeline({ plan }: { plan: PlanView }) {
  const u = useDesignScale()
  const t = plan.trial!
  const per = plan.period ? ` a ${plan.period}` : ''
  const rows = [
    { n: '1', bg: sc.green, ink: ss.white, title: 'Today', body: 'Your free trial starts. Full access.' },
    ...(t.reminderDate
      ? [{ n: String(Math.max(t.days - 2, 1)), bg: oc.gold, ink: oc.pillInk, title: `Day ${Math.max(t.days - 2, 1)}`, body: 'We remind you before it ends.' }]
      : []),
    { n: String(t.days), bg: oc.backInk, ink: ss.white, title: `Day ${t.days}`, body: `Billed ${plan.price}${per}. Cancel before and pay nothing.` },
  ]
  return (
    <Plate radius={18} lift={3} edge={oc.fieldEdge}>
      <View testID="timeline" style={{ padding: 14 * u, gap: 9 * u }}>
        {rows.map((r) => (
          <View key={r.title} style={{ flexDirection: 'row', gap: 10 * u, alignItems: 'flex-start' }}>
            <View style={{ width: 20 * u, height: 20 * u, borderRadius: 20 * u, backgroundColor: r.bg, alignItems: 'center', justifyContent: 'center' }}>
              <Txt size={11} weight="800upright" color={r.ink}>
                {r.n}
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={11} weight="800upright" color={oc.ink}>
                {r.title}
              </Txt>
              <Txt size={11} weight={500} lineHeight={14} color={oc.sub}>
                {r.body}
              </Txt>
            </View>
          </View>
        ))}
      </View>
    </Plate>
  )
}

export default function FreeTrial() {
  const u = useDesignScale()
  const v = useVScale()
  const router = useRouter()
  const { userId } = useAuthContext()
  const help = useHelp()
  const [offer, setOffer] = useState<View_>({ state: 'loading' })
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  /** In: the trial has started (or the player already has access, or the gate cannot work). Nothing here goes back. */
  const enter = useCallback(() => {
    router.replace(getWelcome()?.lost ? '/circle' : '/today')
    setOnboardingTail(false)
    clearDraft()
  }, [router])

  // One quiet retry before showing the error.
  useEffect(() => {
    let live = true
    void (async () => {
      let r = await loadTrialOffer(userId)
      if (r.state === 'failed') r = await loadTrialOffer(userId)
      if (live) setOffer(r)
    })()
    return () => {
      live = false
    }
  }, [userId])
  const tryAgain = async () => {
    setOffer({ state: 'loading' })
    setOffer(await loadTrialOffer(userId))
  }
  // An existing subscriber who signs in already has the entitlement: straight in.
  useEffect(() => {
    if (offer.state === 'active') enter()
  }, [offer.state, enter])

  const ready = offer.state === 'ready' ? offer : null
  const plan = ready ? planViews([ready.pkg], new Date(), ready.introEligible)[0] : null
  const trial = plan?.trial ?? null

  const start = async () => {
    if (!ready || busy) return
    setBusy(true)
    setNote(null)
    try {
      if (await purchase(ready.pkg)) {
        track('trial_started')
        return enter()
      }
    } catch (e) {
      setNote((e as Error).message || 'The purchase did not go through. Please try again.')
    }
    setBusy(false)
  }

  const doRestore = async () => {
    if (busy) return
    setBusy(true)
    setNote(null)
    try {
      if (await restore()) return enter()
      setNote('We couldn’t find a subscription to restore.')
    } catch (e) {
      setNote((e as Error).message || 'We couldn’t restore your purchases. Please try again.')
    }
    setBusy(false)
  }

  const failOpen = () => {
    track('trial_fail_open')
    enter()
  }

  const open = offer.state === 'open'
  const footer =
    offer.state === 'failed' ? (
      <>
        <DockButton testID="retry" label="Try again" ready onPress={() => void tryAgain()} />
        <View style={{ alignItems: 'center' }}>
          <TextLink testID="continue" label="Continue" size={11} color={oc.sub} onPress={failOpen} />
        </View>
      </>
    ) : (
      <>
        <DockButton
          testID="start-trial"
          label={
            open
              ? 'Continue'
              : !plan
                ? 'Loading…'
                : trial
                  ? `Start ${trial.days}-day free trial`
                  : `Subscribe · ${plan.price}${plan.period ? ` a ${plan.period}` : ''}`
          }
          ready={open || (!!plan && !busy)}
          onPress={open ? failOpen : start}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 * u }}>
          <TextLink testID="restore" label="Restore purchases" size={9.5} color={oc.label} onPress={doRestore} />
          <TextLink label="Terms" size={9.5} color={oc.label} onPress={() => Linking.openURL(termsUrl())} />
          {privacyUrl() ? (
            <TextLink label="Privacy" size={9.5} color={oc.label} onPress={() => Linking.openURL(privacyUrl()!)} />
          ) : null}
          {help ? <TextLink testID="help" label="Get help" size={9.5} color={oc.label} onPress={() => void help()} /> : null}
        </View>
      </>
    )

  return (
    <Screen bg={<Meadow />} gap={12} footer={footer}>
      <View style={{ alignItems: 'center', paddingTop: 6 * u }}>
        <Sheep size={116 * v} mood="happy" />
      </View>
      <Headline
        title={trial ? 'Start your free week' : 'Keep growing with Biblemates'}
        sub={
          offer.state === 'failed'
            ? 'We couldn’t reach the store. Check your connection and try again.'
            : trial
              ? `Try everything for ${trial.days} days. Cancel anytime.`
              : 'Everything you need to read, pray and grow together.'
        }
      />
      <View style={{ gap: 10 * u, paddingHorizontal: 6 * u }}>
        {BENEFITS.map((b) => (
          <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
            <Check />
            <Txt size={12} weight={700} color={oc.ink} style={{ flex: 1 }}>
              {b}
            </Txt>
          </View>
        ))}
      </View>
      {plan && trial ? <Timeline plan={plan} /> : null}
      {plan && trial ? (
        <Txt testID="no-payment" size={11} weight="800upright" color={oc.holdDoneInk} style={{ textAlign: 'center' }}>
          No payment due now
        </Txt>
      ) : null}
      {trial && plan ? (
        <Txt size={9.5} weight={500} color={oc.label} style={{ textAlign: 'center' }}>
          Trial ends {shortDate(trial.billingDate)}.
        </Txt>
      ) : null}
      {note ? (
        <Txt testID="trial-note" size={11} weight={600} color={ss.no} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
          {note}
        </Txt>
      ) : null}
    </Screen>
  )
}
