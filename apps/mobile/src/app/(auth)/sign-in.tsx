import { useRef, useState } from 'react'
import { StyleSheet, View, type TextInputInstance } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import * as AppleAuthentication from 'expo-apple-authentication'
import { createScratchClient, supabase } from '../../lib/supabase'
import { claimLook, getMyLook } from '../../lib/look-store'
import { getDraft, updateDraft } from '../../lib/onboarding-draft'
import { stepHref } from '../../lib/onboarding-flow'
import { PROVIDERS, signInWithAppleToken } from '../../lib/onboarding-signup'
import { setOnboardingTail } from '../../lib/onboarding-tail'
import { Button } from '../../components/ui'
import {
  AuthScreen,
  BackButton,
  FadeIn,
  FormError,
  ScreenTitle,
  SwitchLink,
  TextField,
  isEmail,
} from '../../components/onboarding'
import { colors, radii, spacing } from '../../theme/tokens'

type Errors = { email?: string; password?: string; form?: string }

function validate(email: string, password: string): Errors {
  const e: Errors = {}
  if (!isEmail(email)) e.email = 'Enter a valid email address.'
  if (!password) e.password = 'Enter your password.'
  return e
}

export default function SignIn() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const passwordRef = useRef<TextInputInstance>(null)

  const revalidate = (e = email, p = password) => submitted && setErrors(validate(e, p))

  async function signIn() {
    setSubmitted(true)
    const found = validate(email, password)
    setErrors(found)
    if (Object.keys(found).length) return

    setLoading(true)
    setOnboardingTail(true) // keeps this group reachable while signed in, for "Welcome back"
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setLoading(false)
    if (!error) return router.replace('/welcome-back')
    setOnboardingTail(false)
    setErrors({ form: error.message })
  }

  async function withApple() {
    if (loading) return
    setErrors({})
    setLoading(true)
    setOnboardingTail(true)
    const fail = (form?: string) => {
      setOnboardingTail(false)
      setLoading(false)
      setErrors({ form })
    }
    try {
      const { identityToken } = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      })
      if (!identityToken) throw new Error('Apple did not return a sign-in token.')
      const look = getMyLook()
      // A draft with a path means they came here from step 12: a new account can be made from it.
      const draft = getDraft().path
        ? updateDraft({ displayName: getDraft().displayName ?? (look.name.trim().slice(0, 30) || undefined) })
        : null
      const result = await signInWithAppleToken(
        { scratch: createScratchClient(), main: supabase },
        identityToken,
        draft,
        look,
      )
      if ('error' in result) return fail(result.error)
      setLoading(false)
      if (result.existing) return router.replace('/welcome-back')
      claimLook(result.userId)
      router.replace(stepHref(draft?.path === 'join' ? 14 : 13))
    } catch (e) {
      // The user closing Apple's sheet is not an error.
      fail((e as { code?: string }).code === 'ERR_REQUEST_CANCELED' ? undefined : (e as Error).message)
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <BackButton />
      </View>

      <AuthScreen
        footer={
          <>
            <Button label="Sign in" size="lg" loading={loading} onPress={signIn} />
            {PROVIDERS.apple ? (
              <AppleAuthentication.AppleAuthenticationButton
                testID="apple"
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={radii.md}
                style={styles.apple}
                onPress={withApple}
              />
            ) : null}
            <SwitchLink
              prompt="New to Biblemates?"
              action="Create an account"
              onPress={() => router.replace('/')}
            />
          </>
        }
      >
        <FadeIn>
          <ScreenTitle
            eyebrow="Sign in"
            title="Welcome back."
            subtitle="Pick up where your circle left off."
          />
        </FadeIn>

        <FadeIn delay={120} style={styles.form}>
          <FormError message={errors.form} />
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
            value={password}
            onChangeText={(t) => {
              setPassword(t)
              revalidate(email, t)
            }}
            error={errors.password}
            secureToggle
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={signIn}
          />
        </FadeIn>
      </AuthScreen>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.sm },
  form: { gap: spacing.md },
  apple: { height: 48 },
})
