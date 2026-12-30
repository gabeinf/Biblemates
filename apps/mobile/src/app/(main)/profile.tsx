import { useCallback, useEffect, useState } from 'react'
import { Alert, AppState, Linking, ScrollView } from 'react-native'
import Constants from 'expo-constants'
import { useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuthContext, useUserId } from '../../hooks/use-auth-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useHelp } from '../../hooks/use-help'
import { refreshCircle, usePrefs, useUpdatePrefs } from '../../hooks/queries'
import { confirmDelete, restorePurchases, signOut } from '../../lib/account-actions'
import { allowChat, useChatAllowed } from '../../lib/chat-consent'
import { manageSubscription, privacyUrl, termsUrl } from '../../lib/purchases'
import { getLastTranslation, setLastTranslation } from '../../lib/reader-prefs'
import { getPushPermission, registerForPush } from '../../services/notifications'
import { updateProfile } from '../../services/profile'
import { TRANSLATIONS } from '../../constants/books'
import type { TranslationId } from '../../types/bible'
import { AI_SENT } from '../../components/chat/AiCard'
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
  const chatAi = useChatAllowed(userId)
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
  const [pushFailed, setPushFailed] = useState(false)
  const refreshPerm = useCallback(() => {
    getPushPermission().then((status) => {
      setPerm(status)
      if (status === 'granted') {
        registerForPush(userId).then((token) => setPushFailed(!token), () => setPushFailed(true))
      }
    }, () => setPushFailed(true))
  }, [userId])
  const enablePush = async () => {
    try {
      const token = await registerForPush(userId, true)
      const permission = await getPushPermission()
      setPerm(permission)
      setPushFailed(!token && permission === 'granted')
    } catch {
      setPushFailed(true)
    }
  }
  useEffect(() => {
    refreshPerm()
    // Coming back from system Settings should clear the banner.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshPerm())
    return () => sub.remove()
  }, [refreshPerm])
  // Turning a reminder on while the OS hasn't been asked yet is the moment to ask.
  const setReminder = (patch: Partial<NonNullable<typeof prefs.data>>, on: boolean) => {
    save(patch)
    if (on && (perm === 'undetermined' || pushFailed)) void enablePush()
  }

  const p = prefs.data
  const quietOn = p?.quiet_start != null && p?.quiet_end != null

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
            {perm !== 'denied' && (perm === 'undetermined' || pushFailed) && (
              <>
                <Note>{pushFailed
                  ? 'This device couldn’t connect to notifications. Check your connection and try again.'
                  : 'Allow notifications on this device for reminders, nudges and Circle activity.'}</Note>
                <PlateButton
                  {...GREEN}
                  style={{ marginBottom: 6 * u }}
                  label={pushFailed ? 'Retry notifications' : 'Allow notifications'}
                  onPress={enablePush}
                />
              </>
            )}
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
              sub="When someone nudges you, prays for you or hearts your reflection."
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
        <ToggleRow
          label="Scripture chat uses AI"
          sub={AI_SENT}
          value={chatAi}
          onChange={(on) => allowChat(userId, on)}
        />
      </Section>

      {/* Whoever is inside has one, so there is nothing to sell here. */}
      <Section title="Subscription">
        <Row label="Biblemates Pro: active" />
        <Row label="Manage" onPress={() => void manageSubscription()} />
        <Row label="Restore purchases" onPress={restorePurchases} />
      </Section>

      <Section title="Help and legal">
        {help && <Row label="Get help" role="link" onPress={() => void help()} />}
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
