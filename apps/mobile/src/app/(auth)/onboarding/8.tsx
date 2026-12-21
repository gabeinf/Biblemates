/**
 * 8 · Save your progress. Creates the account (no circle needed) and commits the draft in the same call.
 * See docs/specs/onboarding.md → "8 · Save your progress (sign up)".
 */
import { useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native'
import { useRouter } from 'expo-router'
import * as AppleAuthentication from 'expo-apple-authentication'
import Ionicons from '@expo/vector-icons/Ionicons'
import { createScratchClient, supabase } from '../../../lib/supabase'
import { usePlacement } from '../../../lib/superwall'
import { clearDraft, getDraft } from '../../../lib/onboarding-draft'
import { setWelcome } from '../../../lib/welcome-store'
import {
  PROVIDERS,
  onboardingPayload,
  signInWithAppleToken,
  signUpErrorMessage,
} from '../../../lib/onboarding-signup'
import { Button } from '../../../components/ui'
import {
  FadeIn,
  FormError,
  MIN_PASSWORD,
  ScreenTitle,
  TextField,
  isEmail,
} from '../../../components/onboarding'
import { KeyboardScreen } from '../../../components/KeyboardScreen'
import { track } from '../../../lib/analytics'
import { colors, radii, spacing, typography } from '../../../theme/tokens'

const CODE = /^[A-Z0-9]{6,12}$/

const NAME_MAX = 30

type Errors = { name?: string; email?: string; password?: string; code?: string; form?: string }

/** `email` and `password` are null for Apple, which brings its own. */
function validate(
  name: string,
  email: string | null,
  password: string | null,
  code: string | null,
): Errors {
  const e: Errors = {}
  if (!name.trim()) e.name = 'Tell us what your circle should call you.'
  if (email !== null && !isEmail(email)) e.email = 'Enter a valid email address.'
  if (password !== null && password.length < MIN_PASSWORD)
    e.password = `Use at least ${MIN_PASSWORD} characters.`
  if (code !== null && !CODE.test(code)) e.code = 'Invite codes are 6 to 12 letters or numbers.'
  return e
}

export default function SaveProgress() {
  const router = useRouter()
  // shortcut: temporary, to test the paywall; the spec wants it after the first reading instead.
  const { registerPlacement } = usePlacement()
  const [name, setName] = useState(() => getDraft().displayName ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [useEmail, setUseEmail] = useState(false)
  // Joiners already entered a code earlier; everyone else can add one here.
  const hasCode = !!getDraft().inviteCode
  const [codeOpen, setCodeOpen] = useState(false)
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [confirmSent, setConfirmSent] = useState(false)
  const passwordRef = useRef<TextInputInstance>(null)

  const enteredCode = codeOpen && code ? code : null
  // After the first attempt, re-validate as the user types so errors clear.
  const revalidate = (e = email, p = password, c = enteredCode, n = name) =>
    submitted && setErrors(validate(n, e, p, c))

  /** The draft as it goes to the database: the typed name and, if one was entered here, the invite code. */
  const finalDraft = () => {
    const draft = { ...getDraft(), displayName: name.trim() }
    return enteredCode ? { ...draft, path: 'join' as const, inviteCode: enteredCode } : draft
  }

  /** The account exists: forget the draft and let Today greet the player (the sheep's welcome, the first goal done). */
  const accountCreated = (signedIn: boolean) => {
    // With email confirmation on there is no session yet: Today greets nobody until they really sign in.
    if (signedIn) setWelcome(name.trim())
    clearDraft()
    registerPlacement({ placement: 'onboarding_completed' }).catch(() => {})
    track('onboarding_completed')
  }

  async function createAccount() {
    setSubmitted(true)
    const found = validate(name, email, password, enteredCode)
    setErrors(found)
    if (Object.keys(found).length) return

    const draft = finalDraft()
    const answers = onboardingPayload(draft)
    setLoading(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: draft.displayName, onboarding: answers } },
    })
    setLoading(false)

    // Nothing was saved, so the draft stays and the user can fix it and retry here.
    if (error)
      return setErrors({ form: signUpErrorMessage(error.message, answers.path === 'join') })
    accountCreated(!!data.session)
    // With email confirmation on there's no session yet. Otherwise the auth guard
    // takes over and opens the app on the user's new circle.
    if (!data.session) setConfirmSent(true)
  }

  async function withApple() {
    setSubmitted(true)
    const found = validate(name, null, null, enteredCode)
    setErrors(found)
    if (Object.keys(found).length) return
    setLoading(true)
    try {
      const { identityToken } = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      })
      if (!identityToken) throw new Error('Apple did not return a sign-in token.')
      const message = await signInWithAppleToken(
        { scratch: createScratchClient(), main: supabase },
        identityToken,
        finalDraft(),
      )
      if (message) return setErrors({ form: message })
      accountCreated(true)
    } catch (e) {
      // The user closing Apple's sheet is not an error.
      if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED')
        setErrors({ form: (e as Error).message })
    } finally {
      setLoading(false)
    }
  }

  if (confirmSent) {
    return (
      <KeyboardScreen
        footer={
          <Button label="Go to sign in" size="lg" onPress={() => router.replace('/sign-in')} />
        }
      >
        <FadeIn style={styles.confirm}>
          <View style={styles.confirmIcon}>
            <Ionicons name="mail-open-outline" size={30} color={colors.Gold} />
          </View>
          <ScreenTitle
            title="Check your inbox."
            subtitle={`We sent a confirmation link to ${email.trim()}. Open it, then come back and sign in.`}
          />
        </FadeIn>
      </KeyboardScreen>
    )
  }

  return (
    <KeyboardScreen
      footer={
        <>
          {useEmail ? (
            <Button label="Create account" size="lg" loading={loading} onPress={createAccount} />
          ) : null}
          <Text style={styles.note}>Your data stays private.</Text>
        </>
      }
    >
      {hasCode ? null : (
        <View style={styles.chipRow}>
          <Pressable
            onPress={() => setCodeOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityLabel="Have an invite code?"
            accessibilityState={{ expanded: codeOpen }}
            style={styles.chip}
          >
            <Text style={styles.chipText}>Have an invite code?</Text>
          </Pressable>
        </View>
      )}
      {codeOpen ? (
        <TextField
          label="Invite code"
          placeholder="ABC123"
          value={code}
          onChangeText={(t) => {
            const next = t.toUpperCase()
            setCode(next)
            revalidate(email, password, next || null)
          }}
          error={errors.code}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
        />
      ) : null}

      <FadeIn style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          Save your progress
        </Text>
      </FadeIn>

      <FadeIn delay={60}>
        <TextField
          label="What should your circle call you?"
          placeholder="Your first name"
          value={name}
          onChangeText={(t) => {
            setName(t)
            revalidate(email, password, enteredCode, t)
          }}
          error={errors.name}
          maxLength={NAME_MAX}
          autoCapitalize="words"
          autoComplete="given-name"
          textContentType="givenName"
          returnKeyType="next"
        />
      </FadeIn>

      <FadeIn delay={120} style={styles.buttons}>
        <FormError message={errors.form} />
        {PROVIDERS.apple ? (
          <Button
            label="Continue with Apple"
            variant="outline"
            size="lg"
            loading={loading}
            onPress={withApple}
          />
        ) : null}
        {useEmail ? (
          <View style={styles.form}>
            <TextField
              label="Email"
              placeholder="you@example.com"
              value={email}
              onChangeText={(t) => {
                setEmail(t)
                revalidate(t)
              }}
              error={errors.email}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <TextField
              ref={passwordRef}
              label="Password"
              placeholder={`At least ${MIN_PASSWORD} characters`}
              value={password}
              onChangeText={(t) => {
                setPassword(t)
                revalidate(email, t)
              }}
              error={errors.password}
              secureToggle
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={createAccount}
            />
          </View>
        ) : (
          <Button label="Continue with email" size="lg" onPress={() => setUseEmail(true)} />
        )}
      </FadeIn>
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  chipRow: { alignItems: 'flex-end' },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.goldSoft,
  },
  chipText: {
    fontFamily: typography.fontFamily.body,
    fontSize: typography.fontSize.bodySmall,
    color: colors.Gold,
  },
  head: { paddingTop: spacing.xl, paddingBottom: spacing.sm },
  title: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.title,
    lineHeight: Math.round(typography.fontSize.title * 1.15),
    color: colors.Ink,
    textAlign: 'center',
  },
  buttons: { gap: spacing.sm },
  form: { gap: spacing.md },
  note: {
    fontFamily: typography.fontFamily.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
    textAlign: 'center',
  },
  confirm: { gap: spacing.lg, paddingTop: spacing.xl },
  confirmIcon: {
    width: 64,
    height: 64,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
})
