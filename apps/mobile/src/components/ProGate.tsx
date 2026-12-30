/** Keep the recovery controls off screen until Superwall dismisses or cannot present. */
import { useEffect, useRef, useState } from 'react'
import { AppState, Linking, View } from 'react-native'
import { useDesignScale } from '../hooks/use-design-scale'
import { useHelp } from '../hooks/use-help'
import { confirmDelete, restorePurchases, signOut } from '../lib/account-actions'
import { refreshPro, SILENT_MS, type Pro } from '../lib/pro'
import { hasFreeTrial, privacyUrl, termsUrl } from '../lib/purchases'
import { closePaywall, showPaywall } from '../lib/superwall'
import { oc } from '../theme/onboarding'
import { Headline, Screen, useVScale } from './onboarding/Screen'
import { DockButton, TextLink } from './session/parts'
import { Txt } from './quests/parts'
import { LambView } from './ui/LambView'
import { readSaved, writeSaved } from '../lib/quest-store'
import { WelcomeScenes } from './WelcomeScenes'

/** A gift from the dashboard is not told to the phone, so the page asks now and then. */
const ASK_MS = 20_000
/** After a purchase Superwall closes its page itself; one that is still up by then (a gift) is closed. */
const CLOSE_MS = 3000

export function ProGate({ pro, userId }: { pro: Pro; userId?: string | null }) {
  const key = userId ? 'pro-welcome:' + userId : null
  const [returning] = useState(() => !!key && readSaved(key) === '1')
  const [welcome, setWelcome] = useState(returning)
  const [options, setOptions] = useState(false)
  const u = useDesignScale()
  const v = useVScale()
  const { store, known } = pro
  const help = useHelp()
  const here = useRef(true)
  const opened = useRef(returning)
  const [noStore, setNoStore] = useState(false)
  const [busy, setBusy] = useState(false)

  const [trial, setTrial] = useState(false)
  useEffect(() => {
    if (!welcome || store !== 'answered' || busy) return
    let active = true
    const check = () =>
      void hasFreeTrial().then((ok) => {
        if (active) setTrial(ok)
      })
    check()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check()
    })
    return () => {
      active = false
      sub.remove()
    }
  }, [welcome, store, busy])

  useEffect(() => {
    here.current = true
    const ask = () => AppState.currentState !== 'background' && void refreshPro()
    const t = setInterval(ask, ASK_MS)
    return () => {
      here.current = false
      clearInterval(t)
      setTimeout(() => !here.current && closePaywall(), CLOSE_MS)
    }
  }, [])

  const showPlans = async () => {
    setNoStore(false)
    const shown = await showPaywall('pro_gate', {
      wanted: () => here.current,
      onShown: () => setNoStore(false),
    })
    if (!here.current) return
    if (shown && key) writeSaved(key, '1')
    setNoStore(!shown)
    setWelcome(true)
  }
  const seePlans = async () => {
    setBusy(true)
    // a connection that hangs is no answer either
    if (store !== 'answered')
      await Promise.race([refreshPro(), new Promise((ok) => setTimeout(ok, SILENT_MS))])
    await showPlans()
    if (here.current) setBusy(false)
  }
  // By itself, once, and only when the store has said that there is no subscription: never over somebody who has one.
  const first = useRef(showPlans)
  useEffect(() => {
    if (store === 'silent') {
      // After an outage, let the reader choose when to retry.
      opened.current = true
      return
    }
    if (store !== 'answered' || opened.current) return
    opened.current = true
    void first.current()
  }, [store])

  // Keep recovery visible if the store answers after timing out.
  if (!welcome && store === 'silent') setWelcome(true)
  if (!welcome && store !== 'silent') {
    return (
      <View
        testID="pro-loading"
        style={{
          flex: 1,
          backgroundColor: oc.paper,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <LambView view="front" size={144 * v} />
      </View>
    )
  }

  const ended = known && !known.pro && known.until !== null
  const unreachable = noStore || store === 'silent'
  const link = (label: string, onPress: () => void) => (
    <TextLink
      key={label}
      label={label}
      size={11}
      color={oc.sub}
      underline={false}
      slop={{ x: 9, y: 7 }}
      onPress={onPress}
    />
  )
  const open = (url: string) => void Linking.openURL(url).catch(() => {})
  const privacy = privacyUrl()
  return (
    <Screen
      gap={14}
      footer={
        <>
          <DockButton
            testID="see-plans"
            label={trial && store === 'answered' && !noStore ? 'Try for $0.00' : 'See plans'}
            ready={store !== 'asking' && !busy}
            onPress={() => void seePlans()}
          />
          <View style={{ alignItems: 'center', paddingVertical: 10 * u }}>
            {link(options ? 'Hide options' : 'Account & help', () => setOptions(!options))}
          </View>
          {options && (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'center',
                columnGap: 18 * u,
                rowGap: 14 * u,
                paddingTop: 10 * u,
                paddingBottom: 6 * u,
              }}
            >
              {link('Restore purchases', () => void restorePurchases())}
              {help ? link('Get help', () => void help()) : null}
              {link('Log out', () => void signOut())}
              {link('Delete account', confirmDelete)}
              {privacy ? link('Privacy', () => open(privacy)) : null}
              {link('Terms', () => open(termsUrl()))}
            </View>
          )}
        </>
      }
    >
      <View
        testID="pro-gate"
        style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 12 * u }}
      >
        <WelcomeScenes />
        {ended && (
          <Headline
            title="Your plan has ended"
            sub={
              known.sandbox
                ? 'Your test subscription has ended. Start it again, it is free while testing.'
                : 'Choose a plan to continue reading with your circle.'
            }
          />
        )}
        {unreachable ? (
          <Txt
            testID="no-store"
            size={12}
            weight={700}
            color={oc.ink}
            lineHeight={16}
            style={{ textAlign: 'center' }}
            accessibilityLiveRegion="polite"
          >
            We could not reach the store. Try again.
          </Txt>
        ) : null}
      </View>
    </Screen>
  )
}
