import { useCallback, useEffect, useState } from 'react'
import { Alert, AppState, Linking, ScrollView } from 'react-native'
import Constants from 'expo-constants'
import { useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuthContext, useUserId } from '../../hooks/use-auth-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useHelp } from '../../hooks/use-help'
import { refreshCircle, usePrefs, useUpdatePrefs } from '../../hooks/queries'
import { privacyUrl, restore, termsUrl } from '../../lib/purchases'
import { getLastTranslation, setLastTranslation } from '../../lib/reader-prefs'
import { supabase } from '../../lib/supabase'
import { getPushPermission, registerForPush, unregisterPush } from '../../services/notifications'
import { deleteAccount, updateProfile } from '../../services/profile'
import { TRANSLATIONS } from '../../constants/books'
import type { TranslationId } from '../../types/bible'
import { NameSheet } from '../../components/circle/NameSheet'
import { GREEN, PlateButton } from '../../components/circle/parts'
import { Txt } from '../../components/quests/parts'
import { CircleSettings } from '../../components/settings/CircleSettings'
import {
  Chips,
  Failed,
  Note,
  Row,
  Section,
  TimeRow,
  ToggleRow,
} from '../../components/settings/parts'
import { RowSkeleton } from '../../components/Skeleton'
import { cc } from '../../theme/circle'

/** Settings, opened from the menu on the Circle tab. The route keeps its old name, so old links and notifications open it. */
export default function Settings() {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const qc = useQueryClient()
  const userId = useUserId()
  const { profile, claims, refreshProfile } = useAuthContext()
  const [naming, setNaming] = useState(false)
  const help = useHelp()
  const rename = async (name: string) => {
    await updateProfile(userId, { display_name: name })
    await refreshProfile()
    refreshCircle(qc)
  }
  const prefs = usePrefs()
  const updatePrefs = useUpdatePrefs()
  // A failed save is rolled back by the hook; tell the user so the toggle doesn't look saved.
  const save = (patch: Partial<NonNullable<typeof prefs.data>>) =>
    updatePrefs.mutate(patch, {
      onError: () =>
        Alert.alert(
          'Could not save',
          'Your change was not saved. Check your connection and try again.',
        ),
    })
  // Same on-device preference the Bible screen reads when it opens.
  const [translation, setTranslation] = useState<TranslationId>(getLastTranslation)
  const pickTranslation = (t: TranslationId) => {
    setTranslation(t)
    setLastTranslation(t)
  }

  const [perm, setPerm] = useState<Awaited<ReturnType<typeof getPushPermission>>>('granted')
  const refreshPerm = useCallback(() => {
    getPushPermission().then(setPerm, () => {})
  }, [])
  useEffect(() => {
    refreshPerm()
    // Coming back from system Settings should clear the banner.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshPerm())
    return () => sub.remove()
  }, [refreshPerm])
  // Turning a reminder on while the OS hasn't been asked yet is the moment to ask.
  const setReminder = (patch: Partial<NonNullable<typeof prefs.data>>, on: boolean) => {
    save(patch)
    if (on && perm === 'undetermined') registerForPush(userId, true).then(refreshPerm, () => {})
  }

  const p = prefs.data
  const quietOn = p?.quiet_start != null && p?.quiet_end != null

  const restorePurchases = async () => {
    try {
      const found = await restore()
      Alert.alert(
        found ? 'Purchases restored' : 'Nothing to restore',
        found ? undefined : 'No earlier purchase was found.',
      )
    } catch (e) {
      Alert.alert('Could not restore', e instanceof Error ? e.message : 'Try again.')
    }
  }

  const signOut = async () => {
    try {
      await unregisterPush()
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    } catch (e) {
      Alert.alert('Error signing out', e instanceof Error ? e.message : 'Try again.')
    }
  }

  // Two steps: explain, then a final "Delete forever". Signing out last sends the signed-out guard to onboarding.
  const confirmDelete = () =>
    Alert.alert(
      'Delete account?',
      'This removes your profile, reflections and progress. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () =>
            Alert.alert(
              'Delete forever?',
              'Your account and everything in it will be gone for good.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete forever',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await unregisterPush() // needs the still-valid session, so before the delete
                      await deleteAccount()
                      await supabase.auth.signOut({ scope: 'local' }) // the server-side user is already gone
                    } catch (e) {
                      Alert.alert(
                        'Could not delete account',
                        e instanceof Error ? e.message : 'Try again.',
                      )
                    }
                  },
                },
              ],
            ),
        },
      ],
    )

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: cc.panel }}
      contentContainerStyle={{
        gap: 14 * u,
        paddingTop: 10 * u,
        paddingBottom: insets.bottom + 24 * u,
      }}
    >
      <CircleSettings />

      <Section title="You">
        <Row
          label="Name"
          sub="What your circle sees."
          value={profile === undefined ? ' ' : (profile?.display_name ?? 'You')}
          onPress={() => setNaming(true)}
        />
        {claims?.email && <Row label="Email" value={claims.email} />}
        <Row label="Sign out" onPress={signOut} />
      </Section>

      <Section title="Reminders">
        {!p && prefs.isError && (
          <Failed
            text="We couldn’t load your notification settings."
            onRetry={() => prefs.refetch()}
          />
        )}
        {!p && !prefs.isError && <RowSkeleton count={4} avatar={0} />}
        {p && (
          <>
            {perm === 'denied' && (
              <>
                <Note>
                  Notifications are turned off for Biblemates, so reminders can’t reach you.
                </Note>
                <PlateButton
                  {...GREEN}
                  style={{ marginBottom: 6 * u }}
                  label="Turn on in Settings"
                  onPress={() => Linking.openSettings().catch(() => {})}
                />
              </>
            )}
            <ToggleRow
              label="Daily reading reminder"
              sub="One gentle nudge per day, only if you haven’t read yet."
              value={p.daily_reminder}
              onChange={(v) => setReminder({ daily_reminder: v }, v)}
            />
            {p.daily_reminder && (
              <TimeRow
                label="Reminder time"
                value={p.reminder_hour}
                onChange={(h) => save({ reminder_hour: h })}
              />
            )}
            <ToggleRow
              label="Circle activity"
              sub="When someone finishes the reading, shares a reflection or asks for prayer."
              value={p.circle_activity}
              onChange={(v) => setReminder({ circle_activity: v }, v)}
            />
            <ToggleRow
              label="Encouragement"
              sub="When someone prays for you or hearts your reflection."
              value={p.encouragements}
              onChange={(v) => setReminder({ encouragements: v }, v)}
            />
            <ToggleRow
              label="Quiet hours"
              value={quietOn}
              onChange={(v) =>
                save(v ? { quiet_start: 22, quiet_end: 7 } : { quiet_start: null, quiet_end: null })
              }
            />
            {quietOn && (
              <>
                <TimeRow
                  label="Quiet hours from"
                  value={p.quiet_start!}
                  onChange={(h) => save({ quiet_start: h })}
                />
                <TimeRow
                  label="Quiet hours until"
                  value={p.quiet_end!}
                  onChange={(h) => save({ quiet_end: h })}
                />
              </>
            )}
          </>
        )}
      </Section>

      <Section title="Bible">
        <Txt size={12} weight={600} color={cc.title}>
          Translation
        </Txt>
        <Chips options={TRANSLATIONS} value={translation} onPick={pickTranslation} />
        <Note>{TRANSLATIONS.find((t) => t.id === translation)?.name}</Note>
      </Section>

      <Section title="Help and legal">
        {help && <Row label="Get help" role="link" onPress={() => void help()} />}
        <Row label="Restore purchases" onPress={restorePurchases} />
        {privacyUrl() && (
          <Row
            label="Privacy policy"
            role="link"
            onPress={() => Linking.openURL(privacyUrl()!).catch(() => {})}
          />
        )}
        <Row
          label="Terms of use"
          role="link"
          onPress={() => Linking.openURL(termsUrl()).catch(() => {})}
        />
        <Row label="Version" value={Constants.expoConfig?.version ?? ''} />
      </Section>

      <Section>
        <Row label="Delete account" danger onPress={confirmDelete} />
      </Section>

      {naming && (
        <NameSheet
          title="The name your circle sees"
          value={profile?.display_name ?? ''}
          maxLength={40}
          onSave={rename}
          onClose={() => setNaming(false)}
        />
      )}
    </ScrollView>
  )
}
