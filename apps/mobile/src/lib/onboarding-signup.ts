/**
 * Step 12 helpers: what the sign-up call carries, and which providers are switched on.
 * The answers ride in the auth user's metadata, and `handle_new_user` (see the 20261223120000 migration)
 * applies them in the same transaction as the account.
 */
import { Platform } from 'react-native'
import type { OnboardingDraft } from '@biblemates/shared'
import type { SheepLook } from './sheepLook'

export const DEFAULT_DAYS = 5

/** The answers the database writes: a new circle or a joined one, the sheep's look, and (server-side) the lesson's seeds. */
export function onboardingPayload(draft: OnboardingDraft, look?: SheepLook) {
  const extra = look ? { look } : {}
  return draft.path === 'join'
    ? { path: 'join' as const, inviteCode: draft.inviteCode, ...extra }
    : {
        path: 'create' as const,
        circleName: draft.circleName,
        daysPerWeek: draft.daysPerWeek ?? DEFAULT_DAYS,
        ...extra,
      }
}

/** Apple sign-in is iOS-only (native sheet). Google is not wired yet (needs OAuth client IDs), so it has no button. */
export const PROVIDERS = {
  apple: Platform.OS === 'ios',
}

/** Supabase hides a failed sign-up trigger behind "Database error", so say what likely went wrong. */
export function signUpErrorMessage(message: string, joining: boolean): string {
  return joining && /database error/i.test(message)
    ? 'We couldn’t find a circle for that invite code. Check it and try again.'
    : message
}

type Err = { message: string; code?: string } | null
type Session = { access_token: string; refresh_token: string; user: { id: string } }
type Rows = PromiseLike<{ data: unknown; error: Err }>
type Table = { select(columns: string): { eq(column: string, value: string): { limit(n: number): Rows } } }
type Scratch = {
  auth: {
    signInWithIdToken(a: {
      provider: 'apple'
      token: string
    }): Promise<{ data: { session: Session | null }; error: Err }>
    signOut(o: { scope: 'local' }): Promise<unknown>
  }
  from(table: string): unknown
  rpc(
    fn: 'complete_onboarding',
    args: { answers: unknown; display: string | null },
  ): PromiseLike<{ error: Err }>
}
type Main = { auth: { setSession(s: Session): Promise<{ error: Err }> } }

/**
 * Whether this account has played before: a sheep, a circle, a farm or anything earned. Read from tables every server
 * version has or may lack; a missing one counts as empty, any other failure throws (never guess "new").
 */
export async function hasPlayed(client: Pick<Scratch, 'from'>, uid: string): Promise<boolean> {
  const found = await Promise.all(
    (['profiles', 'circle_members', 'seed_ledger', 'pasture_gifts', 'pasture_farms'] as const).map(async (table) => {
      const profile = table === 'profiles'
      const { data, error } = await (client.from(table) as Table)
        .select(profile ? 'sheep_look' : 'user_id')
        .eq(profile ? 'id' : 'user_id', uid)
        .limit(1)
      if (error) {
        if (/^(PGRST205|42P01|PGRST204|42703)$/.test(error.code ?? '')) return false
        throw new Error(error.message)
      }
      const rows = (data ?? []) as { sheep_look?: unknown }[]
      return profile ? !!rows[0]?.sheep_look : rows.length > 0
    }),
  )
  return found.includes(true)
}

/** The account whose draft write got no answer: it may have landed, and the account is still the new one. */
let unanswered: string | null = null

export type AppleResult = { error: string } | { userId: string; existing: boolean }

/**
 * Provider sign-in. The session is created on a scratch client first, so the app's auth guard doesn't move the user
 * mid-write. An account that has played keeps everything: nothing of the draft is written. A new one gets the draft in
 * one RPC, and only then is the session handed to the real client. A failure leaves the user here to retry.
 * `draft` null: there is nothing to make an account from (the sign-in screen, before onboarding).
 */
export async function signInWithAppleToken(
  { scratch, main }: { scratch: Scratch; main: Main },
  token: string,
  draft: OnboardingDraft | null,
  look?: SheepLook,
): Promise<AppleResult> {
  const { data, error } = await scratch.auth.signInWithIdToken({ provider: 'apple', token })
  if (error || !data.session) return { error: error?.message ?? 'Apple sign-in failed.' }
  const userId = data.session.user.id
  // Local only: the default would sign this player out on their other devices too.
  const stop = async (message: string): Promise<AppleResult> => {
    await scratch.auth.signOut({ scope: 'local' })
    return { error: message }
  }
  let played: boolean
  try {
    played = await hasPlayed(scratch, userId)
  } catch (e) {
    return stop((e as Error).message)
  }
  const existing = played && unanswered !== userId
  if (!played) {
    if (!draft) return stop('There’s no account for this Apple ID yet. Create one to get started.')
    const { error: writeError } = await scratch.rpc('complete_onboarding', {
      answers: onboardingPayload(draft, look),
      display: draft.displayName || null,
    })
    if (writeError) {
      unanswered = userId
      return stop(signUpErrorMessage(writeError.message, draft.path === 'join'))
    }
  }
  const { error: sessionError } = await main.auth.setSession(data.session)
  if (sessionError) {
    if (!existing) unanswered = userId
    return { error: sessionError.message }
  }
  unanswered = null
  return { userId, existing }
}
