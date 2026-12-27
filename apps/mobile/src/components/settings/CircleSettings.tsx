import { useState } from 'react'
import { Alert, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import { useUserId } from '../../hooks/use-auth-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useLooks, useMyLook } from '../../hooks/use-my-look'
import {
  useAppConfig,
  useChangeCircle,
  useCircleStudy,
  useLeaveCircle,
  useMembers,
  useMyCircle,
} from '../../hooks/queries'
import { circleNow } from '../../lib/circle-people'
import { CIRCLE_CLOSED, MAX_CIRCLE } from '../../lib/invite-code'
import { inviteText, shareInvite } from '../../lib/invites'
import { startsLine } from '../../lib/study-day'
import { DEFAULT_LOOK } from '../../lib/sheepLook'
import { errorText } from '../../lib/time-limit'
import type { CircleChange } from '../../services/circles'
import { cc } from '../../theme/circle'
import type { Circle } from '../../types/db'
import { NameSheet } from '../circle/NameSheet'
import { GREEN, PlateButton, QUIET } from '../circle/parts'
import { Txt } from '../quests/parts'
import { SheepPfp } from '../SheepPfp'
import { NextStudySheet } from '../study/Sheets'
import { RowSkeleton } from '../Skeleton'
import { Failed, Note, Row, Section, ToggleRow } from './parts'

/** Asked first, so nothing goes at a slip of the finger. */
const sure = (title: string, text: string | undefined, yes: string, onYes: () => void) =>
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: yes, style: 'destructive', onPress: onYes },
  ])

/** "Your circle", and for its owner what only they can do; without a circle, the ways into one. */
export function CircleSettings() {
  const router = useRouter()
  const circle = useMyCircle()
  const start = (how: 'create' | 'join') => () =>
    router.navigate({ pathname: '/circle', params: { start: how } })
  if (circle.data) return <Mine key={circle.data.id} circle={circle.data} />
  return (
    <Section title="Your circle">
      {circle.data === null ? (
        <>
          <PlateButton {...GREEN} label="Start a new circle" onPress={start('create')} />
          <PlateButton {...QUIET} label="I have an invite code" onPress={start('join')} />
        </>
      ) : circle.isError ? (
        <Failed text="We couldn’t load your circle." onRetry={() => void circle.refetch()} />
      ) : (
        <RowSkeleton count={2} avatar={30} />
      )}
    </Section>
  )
}

function Mine({ circle }: { circle: Circle }) {
  const u = useDesignScale()
  const me = useUserId()
  const members = useMembers(circle.id)
  const change = useChangeCircle()
  const leave = useLeaveCircle()
  const [copied, setCopied] = useState('')
  const [naming, setNaming] = useState(false)
  const config = useAppConfig()
  const study = useCircleStudy(circle.id).data
  const [picking, setPicking] = useState(false)

  const all = members.data ?? []
  const now = circleNow(
    all.map((m) => ({ id: m.user_id, name: m.profile?.display_name ?? null, in: false })),
    me,
  )
  const mine = useMyLook()
  const looks = useLooks(all.map((m) => m.user_id).filter((id) => id !== me))
  const owner = all.find((m) => m.role === 'owner')?.user_id
  // `open` is missing on a server that has none of the owner's functions
  const mayChange = owner === me && circle.open !== undefined
  const busy = change.isPending || leave.isPending
  const send = (c: CircleChange) =>
    change.mutate(c, { onError: (e) => Alert.alert('Could not save', errorText(e)) })
  const open =
    change.isPending && change.variables.do === 'open' ? change.variables.open : circle.open
  const why =
    all.length >= MAX_CIRCLE
      ? `This circle is full: ${MAX_CIRCLE} is the most.`
      : open === false
        ? CIRCLE_CLOSED
        : null

  return (
    <>
      <Section title="Your circle">
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 * u }}>
          <Txt size={15} weight={700} color={cc.title} style={{ flex: 1 }}>
            {circle.name}
          </Txt>
          {members.data && (
            <Txt testID="head-count" size={11} weight={600} color={cc.name}>
              {/* a circle from before the limit may be larger */}
              {all.length > MAX_CIRCLE ? `${all.length} people` : `${all.length} of ${MAX_CIRCLE}`}
            </Txt>
          )}
        </View>
        {members.isPending && <RowSkeleton count={3} avatar={30} />}
        {members.isError && !members.data && (
          <Failed text="We couldn’t load who is in it." onRetry={() => void members.refetch()} />
        )}
        {now.seats.map((s) => (
          <View
            key={s.id}
            testID="settings-member"
            style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9 * u }}
          >
            <SheepPfp
              look={s.you ? mine : (looks?.[s.id] ?? DEFAULT_LOOK)}
              size={30 * u}
              name={s.label}
            />
            <Txt size={12} weight={600} color={cc.title} numberOfLines={1} style={{ flex: 1 }}>
              {s.label}
            </Txt>
            {s.id === owner && <Note>owner</Note>}
            {mayChange && !s.you && (
              <PlateButton
                {...QUIET}
                label="Remove"
                accessibilityLabel={`Remove ${s.label}`}
                disabled={busy}
                onPress={() =>
                  sure(
                    `Remove ${s.label} from the circle?`,
                    'They keep their sheep, farm and streak count.',
                    'Remove',
                    () => send({ do: 'remove', userId: s.id }),
                  )
                }
              />
            )}
          </View>
        ))}
        {why ? (
          <Note>{why}</Note>
        ) : (
          <View style={{ gap: 9 * u, paddingBottom: 3 * u }}>
            <PlateButton
              {...GREEN}
              label="Invite someone"
              onPress={() =>
                void shareInvite(inviteText(circle.name, circle.invite_code, config?.install_url))
              }
            />
            <PlateButton
              {...QUIET}
              label={copied === circle.invite_code ? 'Copied' : `Copy code ${circle.invite_code}`}
              onPress={() =>
                void Clipboard.setStringAsync(circle.invite_code).then(() =>
                  setCopied(circle.invite_code),
                )
              }
            />
          </View>
        )}
        <Row
          label="Leave circle"
          danger
          disabled={busy}
          onPress={() =>
            sure(
              'Leave circle?',
              `You'll stop seeing ${circle.name}'s reading and reflections.`,
              'Leave',
              () =>
                leave.mutate(undefined, {
                  onError: (e) => Alert.alert('Could not leave', errorText(e)),
                }),
            )
          }
        />
      </Section>
      {mayChange && (
        <Section title="For the owner">
          <Row label="Rename" disabled={busy} onPress={() => setNaming(true)} />
          {study && config && (
            <Row
              label="Change study"
              sub={study.next && startsLine(study.next)}
              value={study.study.title}
              disabled={busy}
              onPress={() => setPicking(true)}
            />
          )}
          <Row
            label="New invite code"
            sub="The old one stops working at once."
            disabled={busy}
            onPress={() =>
              sure('New invite code?', 'The old one stops working at once.', 'New code', () =>
                send({ do: 'code' }),
              )
            }
          />
          <ToggleRow
            label="Let new people join"
            value={!!open}
            disabled={busy}
            onChange={(v) => send({ do: 'open', open: v })}
          />
        </Section>
      )}
      {study && (
        <NextStudySheet
          ask
          visible={picking && mayChange}
          onClose={() => setPicking(false)}
          cs={study}
        />
      )}
      {naming && (
        <NameSheet
          title="Name of the circle"
          value={circle.name}
          maxLength={60}
          onSave={(name) => change.mutateAsync({ do: 'rename', name })}
          onClose={() => setNaming(false)}
        />
      )}
    </>
  )
}
