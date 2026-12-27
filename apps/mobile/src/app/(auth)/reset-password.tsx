/**
 * Forgot password: the email, the 6-digit code from it (read on any device), a new password, signed in. The server is asked through a
 * client that keeps no session, so the app is signed in only once the password is saved. Nothing here says whether an email has an
 * account: whatever the server answers about that, the next screen is the same.
 */
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { FormError, MIN_PASSWORD, isEmail } from '../../components/onboarding'
import { Field } from '../../components/onboarding/kit'
import { BackChevron, Headline, Screen } from '../../components/onboarding/Screen'
import { Txt } from '../../components/quests/parts'
import { DockButton, TextLink } from '../../components/session/parts'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useLeave } from '../../hooks/use-leave'
import { setOnboardingTail } from '../../lib/onboarding-tail'
import { createScratchClient, supabase } from '../../lib/supabase'
import { NO_ANSWER, errorText } from '../../lib/time-limit'
import { oc } from '../../theme/onboarding'

type Step = 'email' | 'code' | 'password' | 'apple'
type AuthError = { message: string; code?: string; status?: number }

const RESEND_MS = 60_000
const TOO_MANY = 'Too many tries. Wait a few minutes, then try again.'
const BAD_CODE = 'That code is wrong or no longer works. Check it, or ask for a new one.'

/** Too many tries from this phone, or no answer: true of every email alike. Null for anything else. */
const anyones = (e: AuthError) =>
  e.code === 'over_request_rate_limit'
    ? TOO_MANY
    : !e.status
      ? errorText(e as Error)
      : e.status > 500
        ? NO_ANSWER
        : null

export default function ResetPassword() {
  const u = useDesignScale()
  const router = useRouter()
  const leave = useLeave('/sign-in')
  const params = useLocalSearchParams<{ email?: string }>()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState(params.email ?? '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [client] = useState(createScratchClient)
  const asked = useRef({ email: '', at: 0 })
  const to = email.trim()

  const go = (next: Step) => {
    setError(null)
    setNote(null)
    setStep(next)
  }
  /** One request at a time; whatever it throws is said. */
  const run = async (task: () => Promise<string | null | void>) => {
    if (busy) return
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      setError((await task()) ?? null)
    } catch (e) {
      setError(errorText(e as Error))
    } finally {
      setBusy(false)
    }
  }

  const send = () =>
    run(async () => {
      if (!isEmail(to)) return 'Enter a valid email address.'
      const again = asked.current.email === to && Date.now() - asked.current.at < RESEND_MS
      if (again && step === 'code') return 'Wait a minute before you ask for another code.'
      if (!again) {
        const { error: e } = await client.auth.resetPasswordForEmail(to)
        // Any other refusal happens only to an email that has an account (one email a minute), so it is not shown.
        const said = e && anyones(e)
        if (said) return said
        asked.current = { email: to, at: Date.now() }
      }
      setCode('')
      if (step === 'code')
        setNote(`If ${to} has an account, a new code is on its way. Use the newest one.`)
      else go('code')
    })

  const check = () =>
    run(async () => {
      if (!/^\d{6}$/.test(code)) return 'Enter the 6 digits from the email.'
      const { data, error: e } = await client.auth.verifyOtp({
        email: to,
        token: code,
        type: 'recovery',
      })
      if (e) return anyones(e) ?? (e.status === 500 ? NO_ANSWER : BAD_CODE)
      asked.current = { email: '', at: 0 } // used now: whoever comes back here needs another one
      const ways: string[] = data.user?.app_metadata?.providers ?? []
      go(ways.includes('apple') && !ways.includes('email') ? 'apple' : 'password')
    })

  const save = () =>
    run(async () => {
      if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`
      const { error: e } = await client.auth.updateUser({ password })
      // The password they have already is as good as a new one.
      if (e && e.code !== 'same_password') return anyones(e) ?? e.message
      const { data } = await client.auth.getSession()
      if (!data.session) return go('email')
      setOnboardingTail(true) // keeps this group reachable while signed in, for "Welcome back"
      const { error: signIn } = await supabase.auth.setSession(data.session)
      if (signIn) {
        setOnboardingTail(false)
        return errorText(signIn)
      }
      router.replace('/welcome-back')
    })

  const back = () => (step === 'email' || step === 'apple' ? leave() : go('email'))
  const at = {
    email: {
      title: 'Forgot your password?',
      sub: 'Enter your email and we’ll send you a 6-digit code.',
      label: 'Send code',
      act: send,
    },
    code: {
      title: 'Check your email',
      sub: `If ${to} has an account, a 6-digit code is on its way. You can read it on any device.`,
      label: 'Continue',
      act: check,
    },
    password: {
      title: 'Choose a new password',
      sub: 'Then you’re signed in.',
      label: 'Save and sign in',
      act: save,
    },
    apple: {
      title: 'This account uses Apple',
      sub: 'There is no password to change. Go back and tap “Continue with Apple”.',
      label: 'Go back',
      act: leave,
    },
  }[step]

  return (
    <Screen
      keyboard
      gap={14}
      header={<BackChevron onPress={back} />}
      footer={<DockButton testID="submit" label={at.label} ready={!busy} onPress={at.act} />}
    >
      <Headline title={at.title} sub={at.sub} />
      {step === 'email' && (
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
          returnKeyType="send"
          onSubmitEditing={send}
        />
      )}
      {step === 'code' && (
        <Field
          mono
          testID="code-field"
          accessibilityLabel="6-digit code"
          placeholder="000000"
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
        />
      )}
      {step === 'password' && (
        <Field
          testID="password-field"
          accessibilityLabel="New password"
          placeholder={`New password (${MIN_PASSWORD}+ characters)`}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={save}
        />
      )}
      <FormError message={error} />
      {note && (
        <Txt
          size={11}
          weight={600}
          color={oc.holdDoneInk}
          style={{ textAlign: 'center' }}
          accessibilityLiveRegion="polite"
        >
          {note}
        </Txt>
      )}
      {step === 'code' && (
        <View style={{ alignItems: 'center' }}>
          <TextLink
            testID="resend"
            label="Send a new code"
            size={11}
            color={oc.sub}
            onPress={send}
          />
        </View>
      )}
      {(step === 'email' || step === 'code') && (
        <Txt
          size={10.5}
          weight={500}
          lineHeight={14}
          color={oc.sub}
          style={{ textAlign: 'center', paddingHorizontal: 8 * u }}
        >
          Signed up with Apple? Then there is no password: go back and tap “Continue with Apple”.
        </Txt>
      )}
    </Screen>
  )
}
