/**
 * The page before the app for a player without an active subscription. Superwall's paywall opens over it by itself, and its close button
 * leads back here. From here they can see the plans again, restore, get help, log out or delete the account, so nobody is stuck.
 */
import { useEffect, useRef, useState } from 'react'
import { AppState, Linking, View } from 'react-native'
import { useDesignScale } from '../hooks/use-design-scale'
import { useHelp } from '../hooks/use-help'
import { confirmDelete, restorePurchases, signOut } from '../lib/account-actions'
import { refreshPro, SILENT_MS, type Pro } from '../lib/pro'
import { privacyUrl, termsUrl } from '../lib/purchases'
import { closePaywall, showPaywall } from '../lib/superwall'
import { oc } from '../theme/onboarding'
import { Headline, Screen, useVScale } from './onboarding/Screen'
import { DockButton, TextLink } from './session/parts'
import { Txt } from './quests/parts'
import { LambStatic } from './ui/LambStatic'

/** A require under __DEV__ stays out of release bundles. */
const DevPro = __DEV__ ? (require('./DevPro') as typeof import('./DevPro')).DevPro : null

/** A gift from the dashboard is not told to the phone, so the page asks now and then. */
const ASK_MS = 20_000
/** After a purchase Superwall closes its page itself; one that is still up by then (a gift) is closed. */
const CLOSE_MS = 3000

export function ProGate({ pro }: { pro: Pro }) {
  const u = useDesignScale()
  const v = useVScale()
  const { store, known } = pro
  const help = useHelp()
  const here = useRef(true)
  const opened = useRef(false)
  const [noStore, setNoStore] = useState(false)
  const [busy, setBusy] = useState(false)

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
    if (here.current) setNoStore(!shown)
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
    if (store !== 'answered' || opened.current) return
    opened.current = true
    void first.current()
  }, [store])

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
            label="See plans"
            ready={store !== 'asking' && !busy}
            onPress={() => void seePlans()}
          />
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
        </>
      }
    >
      {DevPro && <DevPro />}
      <View
        testID="pro-gate"
        style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 * u }}
      >
        <LambStatic view="front" size={150 * v} />
        <Headline
          title="Your pasture is ready."
          sub={
            !ended
              ? undefined
              : known.sandbox
                ? 'Your test subscription has ended. Start it again, it is free while testing.'
                : 'Your subscription has ended.'
          }
        />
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
