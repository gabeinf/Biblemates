/**
 * 13 · Send your invites (create path, after the account exists). The new circle's real code (tap to copy), the friends
 * picked in step 10 each with a Send button, and "Send invites" for all. With nobody picked it is "Share invite link".
 * See docs/specs/onboarding.md → "13 · Send your invites".
 */
import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { useRouter } from 'expo-router'
import type { OnboardingFriend } from '@biblemates/shared'
import { Initial } from '../../../components/onboarding/kit'
import { Meadow } from '../../../components/onboarding/Meadow'
import { Screen, useVScale } from '../../../components/onboarding/Screen'
import { Sheep } from '../../../components/onboarding/Sheep'
import { Txt } from '../../../components/quests/parts'
import { OutlinedTitle } from '../../../components/ui/OutlinedTitle'
import { DockButton, Plate, TextLink, WEB_NO_SELECT } from '../../../components/session/parts'
import { useAuthContext } from '../../../hooks/use-auth-context'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { useAppConfig, useMyCircle } from '../../../hooks/queries'
import { track } from '../../../lib/analytics'
import { finishOnboarding } from '../../../lib/finish-onboarding'
import { allSent, inviteButtonLabel, inviteText, markSent, sendInvite, shareInvite } from '../../../lib/invites'
import { getDraft } from '../../../lib/onboarding-draft'
import { MONO, oc } from '../../../theme/onboarding'
import { ss } from '../../../theme/session'

export default function SendInvites() {
  const u = useDesignScale()
  const v = useVScale()
  const router = useRouter()
  const { userId } = useAuthContext()
  const circle = useMyCircle()
  const config = useAppConfig()
  const friends: OnboardingFriend[] = getDraft().friends ?? []
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set())
  const [shared, setShared] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const refetch = circle.refetch
  // The circle was made a moment ago, in the sign-up call: read it fresh rather than from a cache.
  useEffect(() => {
    if (userId) void refetch()
  }, [userId, refetch])
  useEffect(() => () => void (copyTimer.current && clearTimeout(copyTimer.current)), [])

  const code = circle.data?.invite_code
  const name = circle.data?.name ?? getDraft().circleName ?? 'Your circle'
  // friends without the app need its address: wait until it is known whether there is one
  const message = code && config !== undefined ? inviteText(name, code, config?.install_url) : null
  const done = friends.length === 0 ? shared : allSent(friends, sent)

  const sendOne = async (f: OnboardingFriend) => {
    if (!message || sent.has(f.id)) return false
    const r = await sendInvite(f, message)
    if (r === 'sent') {
      setSent((s) => markSent(s, f.id))
      return true
    }
    return false
  }

  const primary = async () => {
    if (done) {
      if (sent.size || shared) track('invites_sent', { count: sent.size })
      return finishOnboarding(router)
    }
    if (!message || busy) return
    setBusy(true)
    if (friends.length === 0) setShared((await shareInvite(message)) === 'sent')
    // One text at a time; a cancelled composer stops the run, so they can pick up where they left off.
    else for (const f of friends) if (!sent.has(f.id) && !(await sendOne(f))) break
    setBusy(false)
  }

  const copy = async () => {
    if (!code) return
    await Clipboard.setStringAsync(code)
    setCopied(true)
    copyTimer.current = setTimeout(() => setCopied(false), 1400)
  }

  return (
    <Screen
      bg={<Meadow />}
      gap={12}
      footer={
        <>
          <DockButton
            testID="send-invites"
            label={inviteButtonLabel(friends, sent, shared)}
            ready={done || !!message}
            onPress={primary}
          />
          {done ? null : (
            <View style={{ alignItems: 'center' }}>
              <TextLink testID="skip" label="Skip for now" size={11} color={oc.sub} onPress={() => finishOnboarding(router)} />
            </View>
          )}
        </>
      }
    >
      <View style={{ alignItems: 'center', paddingTop: 12 * u }}>
        <OutlinedTitle size={24} center>CIRCLE READY!</OutlinedTitle>
      </View>
      <Txt size={11.5} weight={600} color={ss.say} style={{ textAlign: 'center' }}>
        {name} is live. {friends.length ? 'Send your invites now:' : 'Share this code with friends:'}
      </Txt>
      <Plate radius={20} lift={3} edge={oc.fieldEdge}>
        <Pressable
          testID="invite-code"
          onPress={copy}
          accessibilityRole="button"
          accessibilityLabel={code ? `Invite code ${code}. Tap to copy` : 'Loading your invite code'}
          style={{ alignItems: 'center', paddingVertical: 14 * u, gap: 8 * u, ...WEB_NO_SELECT }}
        >
          <Txt size={28} weight="800upright" color={oc.ink} style={{ letterSpacing: 4 * u, fontFamily: MONO }}>
            {code ?? '··········'}
          </Txt>
          <Txt size={9} weight="800upright" color={oc.label} style={{ letterSpacing: 1 * u }}>
            {copied ? 'COPIED!' : 'INVITE CODE · TAP TO COPY'}
          </Txt>
        </Pressable>
      </Plate>
      {circle.isError ? (
        <TextLink testID="retry" label="We couldn’t load your code. Try again" size={11} color={ss.no} onPress={() => void refetch()} />
      ) : null}
      {friends.map((f) => {
        const done_ = sent.has(f.id)
        return (
          <View
            key={f.id}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u, minHeight: 50 * u, borderRadius: 14 * u, backgroundColor: ss.white, paddingHorizontal: 12 * u }}
          >
            <Initial name={f.name} />
            <Txt size={12} weight={700} color={oc.ink} style={{ flex: 1 }} numberOfLines={1}>
              {f.name}
            </Txt>
            <Pressable
              testID={`send-${f.id}`}
              onPress={() => void sendOne(f)}
              disabled={done_ || !message}
              accessibilityRole="button"
              accessibilityLabel={done_ ? `Sent to ${f.name}` : `Send to ${f.name}`}
              style={{
                width: 70 * u,
                height: 30 * u,
                borderRadius: 11 * u,
                backgroundColor: ss.white,
                borderBottomWidth: 3,
                borderBottomColor: oc.chipEdge,
                alignItems: 'center',
                justifyContent: 'center',
                ...WEB_NO_SELECT,
              }}
            >
              <Txt size={11} weight={700} color={done_ ? oc.holdDoneInk : oc.ink}>
                {done_ ? 'Sent ✓' : 'Send'}
              </Txt>
            </Pressable>
          </View>
        )
      })}
      <View style={{ alignItems: 'center', marginTop: 'auto' }}>
        <Sheep size={84 * v} mood="celebrate" />
      </View>
    </Screen>
  )
}
