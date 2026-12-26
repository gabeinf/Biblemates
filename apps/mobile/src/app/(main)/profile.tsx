import { privacyUrl, restore, termsUrl } from '../../lib/purchases'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, AppState, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import Constants from 'expo-constants'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useAuthContext, useUserId } from '../../hooks/use-auth-context'
import { useCircleNow } from '../../hooks/use-circle-now'
import {
  useLeaveCircle,
  useMembers,
  useMyCircle,
  usePrefs,
  useSeedBalance,
  useStreak,
  useStreakHistory,
  useSharedStreak,
  useUpdatePrefs,
} from '../../hooks/queries'
import { useRewardState } from '../../lib/rewards'
import { getPushPermission, registerForPush, unregisterPush } from '../../services/notifications'
import { deleteAccount } from '../../services/profile'
import { supabase } from '../../lib/supabase'
import { errorText } from '../../lib/time-limit'
import { CappedText } from '../../components/ui/AppText'
import { MAX_CIRCLE } from '../../lib/invite-code'
import { inviteText, shareInvite } from '../../lib/invites'
import { getLastTranslation, setLastTranslation } from '../../lib/reader-prefs'
import { TRANSLATIONS } from '../../constants/books'
import type { TranslationId } from '../../types/bible'
import type { Circle } from '../../types/db'
import { WheelPicker } from '../../components/WheelPicker'
import { CircleChooser, type CircleMode } from '../../components/CircleChooser'
import {
  Avatar,
  Button,
  Card,
  Chibi,
  Eyebrow,
  Muted,
  SeedIcon,
  StatTile,
} from '../../components/ui'
import Ionicons from '@expo/vector-icons/Ionicons'
import { NotificationPrefsSkeleton, RowSkeleton } from '../../components/Skeleton'
import { colors, radii, spacing, typography } from '../../theme/tokens'
import { icon, useTheme } from '../../theme'
import { missing } from '../../components/quests/parts'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const hour12 = (h: number) => String(((h + 11) % 12) + 1)
const meridiem = (h: number) => (h < 12 ? 'AM' : 'PM')
const hourLabel = (h: number) => `${hour12(h)}:00 ${meridiem(h)}`

/** A row showing the time; tapping it opens a wheel to change it. */
function TimeRow({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (h: number) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${hourLabel(value)}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={styles.row}
      >
        <CappedText style={[styles.rowLabel, { flex: 1 }]}>{label}</CappedText>
        <CappedText style={styles.timeValue}>{hourLabel(value)}</CappedText>
      </Pressable>
      {open && (
        <WheelPicker
          values={HOURS}
          value={value}
          onChange={onChange}
          format={hour12}
          suffix={meridiem}
          label={label}
        />
      )}
    </View>
  )
}

function ToggleRow({
  label,
  sub,
  value,
  onChange,
}: {
  label: string
  sub?: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <CappedText style={styles.rowLabel}>{label}</CappedText>
        {sub ? <Muted>{sub}</Muted> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.Gold }} />
    </View>
  )
}

/** Invite code, share button and members, for someone who is in a circle. */
function CircleCard({ circle, userId }: { circle: Circle; userId: string }) {
  const members = useMembers(circle.id)
  const known = useCircleNow()?.seats.length ?? 0
  const full = (members.data?.length ?? known) >= MAX_CIRCLE
  return (
    <Card>
      {full && <Muted>{`This circle is full: ${MAX_CIRCLE} is the most.`}</Muted>}
      {!full && (
        <Pressable
          style={styles.codeBox}
          onPress={async () => {
            await Clipboard.setStringAsync(circle.invite_code)
            Alert.alert('Copied', 'Invite code copied to clipboard.')
          }}
        >
          <CappedText style={styles.code}>{circle.invite_code}</CappedText>
          <Muted>Tap to copy</Muted>
        </Pressable>
      )}
      {!full && (
        <Button
          label="Invite someone"
          onPress={() => void shareInvite(inviteText(circle.name, circle.invite_code))}
        />
      )}
      {members.isPending && <RowSkeleton count={3} avatar={30} />}
      {members.isError && !members.data && (
        <Button label="Try again" variant="outline" onPress={() => members.refetch()} />
      )}
      {(members.data ?? []).map((m) => (
        <View key={m.user_id} style={styles.member}>
          <Avatar name={m.profile?.display_name} uri={m.profile?.avatar_url} size={30} />
          <CappedText style={styles.rowLabel}>
            {m.profile?.display_name ?? 'Member'}
            {m.user_id === userId ? ' (you)' : ''}
          </CappedText>
          {m.role === 'owner' && <Muted>owner</Muted>}
        </View>
      ))}
    </Card>
  )
}

function LeaveCircleButton({ circle }: { circle: Circle }) {
  const leave = useLeaveCircle()
  const confirmLeave = () =>
    Alert.alert('Leave circle?', `You'll stop seeing ${circle.name}'s reading and reflections.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () =>
          leave.mutate(undefined, { onError: (e) => Alert.alert('Could not leave', errorText(e)) }),
      },
    ])
  return <Button label="Leave circle" variant="ghost" onPress={confirmLeave} />
}

export default function Profile() {
  const router = useRouter()
  const userId = useUserId()
  const { profile } = useAuthContext()
  // Null when you haven't joined a circle yet: this screen is where you can then join or create one.
  const { data: circle } = useMyCircle()
  const [circleMode, setCircleMode] = useState<CircleMode>('choose')
  // Profile is reachable with or without a circle, so the guards can't move you when that changes
  // (joining, creating or leaving here). Do it from the committed state, after the layout has updated.
  const hadCircle = useRef(circle && true)
  useEffect(() => {
    const had = hadCircle.current
    hadCircle.current = circle && true
    // undefined is not known yet: hearing about the circle is not a change
    if (circle === undefined || had === undefined || had === hadCircle.current) return
    router.replace(circle ? '/today' : '/circle-setup')
  }, [circle, router])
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
  const theme = useTheme()
  const history = useStreakHistory()
  const shared = useSharedStreak()
  const completedAt = history.data?.completedAt ?? []
  const streak = useStreak(completedAt)
  const { on, known, bag } = useRewardState()
  const seeds = useSeedBalance(!!known && !on)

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
    <KeyboardAwareScrollView
      contentContainerStyle={styles.content}
      bottomOffset={spacing.lg}
      keyboardShouldPersistTaps="handled"
    >
      {/* Identity + edit */}
      <View style={styles.identity}>
        <Chibi mood="idle" sheep={streak ? 'proud' : 'idle'} size={72} />
        <Avatar name={profile?.display_name} uri={profile?.avatar_url} size={96} />
        <CappedText style={styles.name}>
          {profile === undefined ? ' ' : (profile?.display_name ?? 'You')}
        </CappedText>
        {circle && <Muted>{circle.name}</Muted>}
        <Button
          label="Edit profile"
          variant="outline"
          onPress={() => router.navigate('/edit-profile')}
          style={styles.editButton}
        />
        <Button
          label="Customize your sheep"
          variant="outline"
          onPress={() => router.navigate('/sheep-creator')}
          style={styles.editButton}
        />
      </View>

      {circle && (
        <View style={styles.stats}>
          <StatTile
            kind="streak"
            label="Streak"
            value={streak ?? missing(shared, 1)}
            icon={<Ionicons name="flame" size={icon.lg} color={theme.streak} />}
            onPress={() => router.navigate('/streak')}
          />
          <StatTile
            kind="seed"
            label={on ? 'Mixed seeds' : 'Seeds'}
            value={(on ? bag?.mixed : seeds.data) ?? missing({ isError: seeds.isError || history.isError }, 2)}
            icon={<SeedIcon />}
            index={1}
            onPress={() => router.navigate('/seeds')}
          />
          <StatTile
            kind="friends"
            label="Days read"
            value={history.data ? completedAt.length : missing(history, 1)}
            index={2}
            onPress={() => router.navigate('/streak')}
          />
        </View>
      )}

      {circle !== undefined && <Eyebrow>{circle ? 'Circle' : 'Join or create a circle'}</Eyebrow>}
      {circle === undefined ? null : circle ? (
        <CircleCard circle={circle} userId={userId} />
      ) : (
        <>
          <Muted>
            Biblemates works best with a small circle: a partner, your family, or a few friends
            reading the same passage each day.
          </Muted>
          <CircleChooser mode={circleMode} onModeChange={setCircleMode} />
        </>
      )}

      <Eyebrow>Notifications</Eyebrow>
      {!p && prefs.isError && (
        <Card style={{ gap: spacing.sm }}>
          <Muted>We couldn&apos;t load your notification settings.</Muted>
          <Button label="Try again" variant="outline" onPress={() => prefs.refetch()} />
        </Card>
      )}
      {!p && !prefs.isError && <NotificationPrefsSkeleton />}
      {p && (
        <Card style={{ gap: spacing.md }}>
          {perm === 'denied' && (
            <View style={{ gap: spacing.sm }}>
              <Muted>
                Notifications are turned off for Biblemates, so reminders can&apos;t reach you.
              </Muted>
              <Button
                label="Turn on in Settings"
                onPress={() => Linking.openSettings().catch(() => {})}
              />
            </View>
          )}
          <ToggleRow
            label="Daily reading reminder"
            sub="One gentle nudge per day, only if you haven't read yet."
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
            <View style={{ gap: spacing.xs }}>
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
            </View>
          )}
        </Card>
      )}

      <Eyebrow>Reading</Eyebrow>
      <Card style={{ gap: spacing.sm }}>
        <CappedText style={styles.rowLabel}>Bible translation</CappedText>
        <View style={styles.pills}>
          {TRANSLATIONS.map((t) => {
            const active = t.id === translation
            return (
              <Pressable
                key={t.id}
                accessibilityRole="radio"
                accessibilityLabel={t.name}
                accessibilityState={{ selected: active }}
                onPress={() => pickTranslation(t.id)}
                style={[styles.pill, active && styles.pillActive]}
              >
                <CappedText style={[styles.pillText, active && { color: colors.surface }]}>
                  {t.id.toUpperCase()}
                </CappedText>
              </Pressable>
            )
          })}
        </View>
        <Muted>{TRANSLATIONS.find((t) => t.id === translation)?.name}</Muted>
      </Card>

      <Eyebrow>Subscription & legal</Eyebrow>
      <Card style={{ gap: spacing.md }}>
        <Pressable accessibilityRole="button" onPress={restorePurchases}>
          <CappedText style={styles.rowLabel}>Restore purchases</CappedText>
        </Pressable>
        {privacyUrl() && (
          <Pressable
            accessibilityRole="link"
            onPress={() => Linking.openURL(privacyUrl()!).catch(() => {})}
          >
            <CappedText style={styles.rowLabel}>Privacy policy</CappedText>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="link"
          onPress={() => Linking.openURL(termsUrl()).catch(() => {})}
        >
          <CappedText style={styles.rowLabel}>Terms of use</CappedText>
        </Pressable>
      </Card>

      <Button label="Sign out" variant="outline" onPress={signOut} />
      {circle && <LeaveCircleButton circle={circle} />}
      <Button label="Delete account" variant="ghost" onPress={confirmDelete} />
      <Muted style={{ textAlign: 'center' }}>Biblemates {Constants.expoConfig?.version}</Muted>
    </KeyboardAwareScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  identity: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md },
  name: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.title,
    color: colors.Ink,
    marginTop: spacing.xs,
  },
  stats: { flexDirection: 'row', gap: spacing.sm },
  editButton: { alignSelf: 'stretch', marginTop: spacing.sm },
  codeBox: {
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.goldSoft,
    borderRadius: radii.md,
  },
  code: {
    fontFamily: typography.fontFamily.body,
    fontSize: 28,
    letterSpacing: 8,
    color: colors.Gold,
  },
  member: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowLabel: {
    fontFamily: typography.fontFamily.body,
    fontSize: 16,
    color: colors.Ink,
    flexShrink: 1,
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  pill: {
    minHeight: 44,
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.Gold,
  },
  pillActive: { backgroundColor: colors.Gold },
  pillText: { fontFamily: typography.fontFamily.body, fontSize: 14, color: colors.Gold },
  timeValue: { fontFamily: typography.fontFamily.body, fontSize: 16, color: colors.Gold },
})
