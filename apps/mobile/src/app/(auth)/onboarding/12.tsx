/**
 * 12 · Save your progress. The clean sign-up: Apple, email (create or log in). Creating an account writes the draft in the
 * same call; logging in to an existing account skips it. Create goes on to send the invites (13); join ends
 * here. See docs/specs/onboarding.md → "12 · Save your progress".
 */
import { useRef, useState } from 'react'
import { Linking, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as AppleAuthentication from 'expo-apple-authentication'
import Svg, { Path } from 'react-native-svg'
import { FormError, MIN_PASSWORD, isEmail } from '../../../components/onboarding'
import { CircleChip, Field, Segmented, SsoButton } from '../../../components/onboarding/kit'
import { BackChevron, Headline, Screen } from '../../../components/onboarding/Screen'
import { Txt } from '../../../components/quests/parts'
import { DockButton, TextLink } from '../../../components/session/parts'
import { SheepPfp } from '../../../components/SheepPfp'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useOnboardingNav } from '../../../hooks/use-onboarding'
import { track } from '../../../lib/analytics'
import { claimLook, getMyLook, useMyLook } from '../../../lib/look-store'
import { getDraft, updateDraft } from '../../../lib/onboarding-draft'
import { finishOnboarding } from '../../../lib/finish-onboarding'
import { stepHref } from '../../../lib/onboarding-flow'
import { setOnboardingTail } from '../../../lib/onboarding-tail'
import {
  PROVIDERS,
  onboardingPayload,
  signInWithAppleToken,
  signUpErrorMessage,
} from '../../../lib/onboarding-signup'
import { privacyUrl, termsUrl } from '../../../lib/purchases'
import { createScratchClient, storedUserId, supabase } from '../../../lib/supabase'
import { NO_ANSWER } from '../../../lib/time-limit'
import { setWelcome } from '../../../lib/welcome-store'
import { CIRCLE_CLOSED, CIRCLE_FULL, CODE_REPLACED } from '../../../lib/invite-code'
import { getMyCircle, previewCircle } from '../../../services/circles'
import { oc } from '../../../theme/onboarding'
import { ss } from '../../../theme/session'

type Mode = 'main' | 'create' | 'login'
const NAME_MAX = 30

const APPLE =
  'M16.4 12.7c0-2.2 1.8-3.2 1.9-3.3-1-1.5-2.6-1.7-3.2-1.7-1.3-.1-2.6.8-3.3.8s-1.7-.8-2.8-.8c-1.4 0-2.8.8-3.5 2.1-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.2 1.100 0 1.500-.7 2.800-.7s1.700.7 2.800.7 1.900-1 2.600-2.100c.8-1.200 1.100-2.300 1.200-2.400 0 0-2.300-.9-2.300-3.400zM14.3 6.3c.6-.7 1-1.700.9-2.700-.9 0-1.900.6-2.500 1.300-.5.6-1 1.600-.9 2.600 1 .1 1.900-.5 2.500-1.200z'

export default function SaveProgress() {
  const u = useDesignScale()
  const router = useRouter()
  const look = useMyLook()
  const { goBack } = useOnboardingNav()
  const draft = getDraft()
  const join = draft.path === 'join'
  const [mode, setMode] = useState<Mode>('main')
  const [name, setName] = useState(draft.displayName ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [confirmSent, setConfirmSent] = useState(false)

  const circle = draft.circleName ?? (join ? 'your circle' : 'The Flock')
  const friends = draft.friends?.length ?? 0

  const [taken, setTaken] = useState(false)
  /** The email whose sign-up got no answer, and when. */
  const lost = useRef({ email: '', at: 0 })
  /** Account made: forget nothing yet (13 still reads the draft), greet on Today, and move on. */
  const accountCreated = async (shown: string) => {
    // The last seat may have gone, the circle closed or its code been replaced while they signed up: the account is made without a
    // circle, and the app opens on the Circle tab, to start one.
    const me = join ? storedUserId() : null
    const mine = me ? await getMyCircle(me).catch(() => undefined) : undefined
    const lost =
      mine === null
        ? await previewCircle(draft.inviteCode ?? '').then(
            () => CIRCLE_FULL,
            (e: Error) => ([CIRCLE_CLOSED, CODE_REPLACED].includes(e.message) ? e.message : CIRCLE_FULL),
          )
        : undefined
    setWelcome(shown, lost)
    track('onboarding_completed')
    if (join) finishOnboarding(router)
    else router.replace(stepHref(13))
  }

  /** The guard must let a signed-in user stay on these screens, so the flag goes up before the account exists. */
  const begin = () => {
    setError(null)
    setTaken(false)
    setLoading(true)
    setOnboardingTail(true)
  }
  const fail = (message: string) => {
    setOnboardingTail(false)
    setLoading(false)
    setError(message)
  }

  async function createAccount() {
    if (loading) return // the keyboard's Go is there while the button is not
    if (!name.trim()) return setError('Tell us what your circle should call you.')
    if (!isEmail(email)) return setError('Enter a valid email address.')
    if (password.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} characters.`)
    const next = updateDraft({ displayName: name.trim() })
    begin()
    const answers = onboardingPayload(next, getMyLook())
    const lostBefore = lost.current.email === email.trim()
    let { data, error: e } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: next.displayName, onboarding: answers } },
    })
    // The first try did make the account and only its answer was lost: these are its email and password, so go on with it.
    if (lostBefore && e && /already registered/i.test(e.message))
      ({ data, error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password }))
    if (e) {
      if (e.message.includes(NO_ANSWER)) lost.current = { email: email.trim(), at: new Date().getTime() }
      if (/already (been )?registered/i.test(e.message)) return exists()
      return fail(signUpErrorMessage(e.message, join))
    }
    // With email confirmation on, Supabase answers for a taken email with a user that has no identities.
    if (!data.session && data.user?.identities?.length === 0) return exists()
    // With email confirmation on there is no session yet: the player confirms, then signs in.
    if (!data.session) {
      setOnboardingTail(false)
      setLoading(false)
      return setConfirmSent(true)
    }
    // The retry above may have logged in to an account that was there long before this attempt: that one wins.
    // Both ages are the server's own times; the phone only measures how long ago the first try was.
    const age = Date.parse(data.user?.last_sign_in_at ?? '') - Date.parse(data.user?.created_at ?? '')
    if (lostBefore && age > new Date().getTime() - lost.current.at + 5 * 60_000) return welcomeBack()
    const made = data.user?.id ?? storedUserId()
    if (made) claimLook(made)
    await accountCreated(next.displayName!)
    setLoading(false)
  }

  const exists = () => {
    fail('You already have an account.')
    setTaken(true)
  }
  /** An existing account keeps what it has: nothing of the draft is written. */
  const welcomeBack = () => {
    setLoading(false)
    router.replace('/welcome-back')
  }

  async function logIn() {
    if (loading) return
    if (!isEmail(email)) return setError('Enter a valid email address.')
    if (!password) return setError('Enter your password.')
    begin()
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (e) return fail(e.message)
    welcomeBack()
  }

  async function withApple() {
    begin()
    try {
      const { identityToken } = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      })
      if (!identityToken) throw new Error('Apple did not return a sign-in token.')
      // Apple gives no name here, so the circle calls them by their sheep's name.
      const shown = updateDraft({ displayName: look.name.trim().slice(0, NAME_MAX) || undefined }).displayName
      const result = await signInWithAppleToken(
        { scratch: createScratchClient(), main: supabase },
        identityToken,
        getDraft(),
        getMyLook(),
      )
      if ('error' in result) return fail(result.error)
      if (result.existing) return welcomeBack()
      claimLook(result.userId)
      await accountCreated(shown ?? 'friend')
      setLoading(false)
    } catch (e) {
      setOnboardingTail(false)
      setLoading(false)
      // The user closing Apple's sheet is not an error.
      if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED') setError((e as Error).message)
    }
  }

  const toMain = () => {
    setError(null)
    setTaken(false)
    setMode('main')
  }

  if (confirmSent) {
    return (
      <Screen
        footer={<DockButton testID="go-sign-in" label="Go to sign in" ready onPress={() => router.replace('/sign-in')} />}
      >
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Headline
            title="Check your inbox"
            sub={`We sent a confirmation link to ${email.trim()}. Open it, then come back and sign in.`}
          />
        </View>
      </Screen>
    )
  }

  const login = mode === 'login'
  const email_ = mode !== 'main'
  const who = look.name.trim() || 'your sheep'

  // In the footer, above the button: below the fields it is off the screen, and the button seems to do nothing.
  const said = (
    <>
      <FormError message={error} />
      {taken ? (
        <View style={{ alignItems: 'center' }}>
          <TextLink
            testID="taken-log-in"
            label="Log in"
            size={12}
            color={oc.holdDoneInk}
            onPress={() => {
              setError(null)
              setTaken(false)
              setMode('login')
            }}
          />
        </View>
      ) : null}
    </>
  )
  const footer = email_ ? (
    <>
      {said}
      <DockButton
        testID="submit"
        label={login ? 'Log in' : 'Create account'}
        ready={!loading}
        onPress={() => void (login ? logIn() : createAccount())}
      />
      <View style={{ alignItems: 'center' }}>
        <TextLink testID="other-ways" label="Other ways to continue" size={11} color={oc.sub} onPress={toMain} />
      </View>
    </>
  ) : (
    <>
      {said}
      {PROVIDERS.apple ? (
        <SsoButton
          testID="apple"
          kind="apple"
          label="Continue with Apple"
          disabled={loading}
          onPress={() => void withApple()}
          icon={
            <Svg width={18 * u} height={18 * u} viewBox="0 0 24 24" fill={ss.white}>
              <Path d={APPLE} />
            </Svg>
          }
        />
      ) : null}
      <SsoButton testID="email" kind="email" label="Continue with email" onPress={() => setMode('create')} />
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 4 * u }}>
        <Txt size={11} weight={600} color={oc.sub}>
          Already have an account?
        </Txt>
        <TextLink testID="log-in" label="Log in" size={11} color={oc.holdDoneInk} underline={false} onPress={() => setMode('login')} />
      </View>
      <Txt size={9} weight={500} lineHeight={12} color={oc.label} style={{ textAlign: 'center' }}>
        By continuing you agree to our{' '}
        <Txt size={9} weight={700} color={oc.sub} onPress={() => Linking.openURL(termsUrl())}>
          Terms
        </Txt>
        {privacyUrl() ? (
          <>
            {' and '}
            <Txt size={9} weight={700} color={oc.sub} onPress={() => Linking.openURL(privacyUrl()!)}>
              Privacy Policy
            </Txt>
          </>
        ) : null}
        .
      </Txt>
    </>
  )

  return (
    <Screen keyboard gap={14} header={<BackChevron onPress={email_ ? toMain : goBack} />} footer={footer}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ borderRadius: 86 * u, borderWidth: 4, borderColor: oc.gold }}>
          <SheepPfp look={look} size={86 * u - 8} />
        </View>
      </View>
      <Headline
        title={login ? 'Welcome back' : 'Save your progress'}
        sub={
          login
            ? 'Log in to pick up where you left off.'
            : `Create your account to keep ${who}, your lesson and your ${join ? 'circle' : 'streak'}.`
        }
      />
      {login ? null : (
        <CircleChip testID="circle-chip" initial={circle}>
          <Txt size={11.5} weight={600} color={oc.chipGreenInk}>
            {join ? 'Joining ' : ''}
            <Txt size={11.5} weight="800upright" color={oc.chipGreenInk}>
              {circle}
            </Txt>
            {!join && friends ? ` · ${friends} friend${friends > 1 ? 's' : ''}` : ''}
          </Txt>
        </CircleChip>
      )}
      {email_ ? (
        <View style={{ gap: 10 * u }}>
          <Segmented
            label="Account"
            options={[
              { value: 'create', label: 'Create account' },
              { value: 'login', label: 'Log in' },
            ]}
            value={mode as 'create' | 'login'}
            onChange={(m) => {
              setError(null)
              setTaken(false)
              setMode(m)
            }}
          />
          {login ? null : (
            <Field
              testID="display-name"
              accessibilityLabel="What should your circle call you?"
              placeholder="What should your circle call you?"
              value={name}
              onChangeText={setName}
              maxLength={NAME_MAX}
              autoCapitalize="words"
              autoComplete="given-name"
              textContentType="givenName"
            />
          )}
          <Field
            testID="email-field"
            accessibilityLabel="Email"
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <Field
            testID="password-field"
            accessibilityLabel="Password"
            placeholder={`Password (${MIN_PASSWORD}+ characters)`}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={login ? 'current-password' : 'new-password'}
            textContentType={login ? 'password' : 'newPassword'}
            returnKeyType="go"
            onSubmitEditing={login ? logIn : createAccount}
          />
        </View>
      ) : null}
      {taken || login ? (
        <View style={{ alignItems: 'center' }}>
          <TextLink
            testID="forgot"
            label="Forgot password?"
            size={11}
            color={oc.sub}
            onPress={() => router.navigate({ pathname: '/reset-password', params: { email: email.trim() } })}
          />
        </View>
      ) : null}
    </Screen>
  )
}
