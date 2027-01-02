import { Fragment, useRef, useState, type ReactNode } from 'react'
import { Alert, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useStartStudy, useStudies } from '../../hooks/queries'
import { getBook } from '../../constants/books'
import { planSubtitle, usePlans, type Plan } from '../../lib/plans'
import { Book, Spark } from '../quests/icons'
import { useMyLook } from '../../lib/look-store'
import { daysIn, isOver } from '../../lib/study-day'
import { errorText } from '../../lib/time-limit'
import type { CircleStudy, Study } from '../../types/db'
import { SoftScroll } from '../ui/SoftScroll'
import { RowSkeleton } from '../Skeleton'
import { Failed } from '../settings/parts'
import { Box, Slab, Txt } from '../quests/parts'
import { SheepPfp } from '../SheepPfp'
import { Chev, PlanGlyph, SearchIcon } from './icons'
import { BottomSheet, GreenButton } from './parts'
import { TranslationSheet } from './TranslationSheet'
import { useTranslation } from '../../lib/reader-prefs'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

/** Where a sheet's list begins, under its two lines of heading. It runs to the screen's edge. */
const LIST = 62
/** Six chapters in a row with 7 between them, and a hair less: rounded up on some phones, the sixth would wrap. */
const CHAPTER = (267 - 5 * 7) / 6 - 0.2

type Row = {
  id: string
  tile: string
  icon: ReactNode
  label: string
  sub?: string
  value?: string
  onPress?: () => void
}

/** "Your study", behind the sheep at the top right: what you have read, and the ways to what you kept. */
export function ProfileSheet({
  visible,
  onClose,
  chapters,
  onLog,
  onChat,
  onPlans,
}: {
  visible: boolean
  onClose: () => void
  /** Left out while it is not known yet: its place stays blank. */
  chapters?: number
  onLog: () => void
  onChat: () => void
  onPlans: () => void
}) {
  const u = useDesignScale()
  const look = useMyLook()
  const translation = useTranslation()
  const [picking, setPicking] = useState(false)
  const go = (to: () => void) => () => {
    onClose()
    to()
  }
  const rows: Row[] = [
    {
      id: 'log',
      tile: qc.tileBook,
      icon: <Book size={15 * u} />,
      label: 'Activity log',
      sub: 'Journal, notes and highlights',
      onPress: go(onLog),
    },
    {
      id: 'chat',
      tile: qc.tileAnswer,
      icon: (
        <Txt size={12} weight={700} color={qc.bookInk}>
          ?
        </Txt>
      ),
      label: 'Scripture chat',
      onPress: go(onChat),
    },
    {
      id: 'plans',
      tile: qc.tileAnswer,
      icon: <SearchIcon size={15 * u} />,
      label: 'Find plans',
      onPress: go(onPlans),
    },
    {
      id: 'translation',
      tile: sc.close,
      icon: (
        <Txt size={9} weight={700} color={qc.bookInk}>
          Aa
        </Txt>
      ),
      label: 'Translation',
      value: translation.toUpperCase(),
      onPress: () => setPicking(true),
    },
  ]
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      height={274}
      label="Your study"
      testID="profile-sheet"
    >
      <Box x={16} y={22} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
        <View style={{ borderRadius: 24.5 * u, borderWidth: 2.5 * u, borderColor: qc.gold }}>
          <SheepPfp look={look} size={44 * u} />
        </View>
        <View>
          <Txt size={13} weight={700} color={qc.text}>
            Your study
          </Txt>
          <Txt testID="profile-chapters-line" size={9.5} weight={600} color={sc.orange}>
            {chapters === undefined
              ? ' '
              : `${chapters} ${chapters === 1 ? 'chapter' : 'chapters'} read`}
          </Txt>
        </View>
      </Box>
      <Box x={259} y={24}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10 * u}
          style={{
            width: 26 * u,
            height: 26 * u,
            borderRadius: 13 * u,
            backgroundColor: sc.close,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Txt size={14} weight={500} color={sc.closeText}>
            ×
          </Txt>
        </Pressable>
      </Box>
      <Box x={16} y={84} w={267}>
        <Slab w={267} h={rows.length * 40} radius={14} bg={qc.white} edge={qc.cardEdge} lift={2}>
          {rows.map((r, i) => (
            <Fragment key={r.id}>
              <Pressable
                testID={`profile-${r.id}`}
                onPress={r.onPress}
                disabled={!r.onPress}
                accessibilityRole={r.onPress ? 'button' : 'text'}
                accessibilityLabel={[r.label, r.sub, r.value].filter(Boolean).join(', ')}
                style={{
                  height: 40 * u,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10 * u,
                  paddingHorizontal: 12 * u,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: sc.rowDivider,
                }}
              >
                <View
                  style={{
                    width: 24 * u,
                    height: 24 * u,
                    borderRadius: 8 * u,
                    backgroundColor: r.tile,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {r.icon}
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Txt size={10.5} weight={600} color={qc.text}>
                    {r.label}
                  </Txt>
                  {r.sub && (
                    <Txt size={8.5} weight={500} color={sc.rowValue} numberOfLines={1}>
                      {r.sub}
                    </Txt>
                  )}
                </View>
                <View
                  style={{
                    marginLeft: 'auto',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4 * u,
                  }}
                >
                  {r.value && (
                    <Txt size={9} weight={600} color={sc.rowValue}>
                      {r.value}
                    </Txt>
                  )}
                  <Chev size={10 * u} />
                </View>
              </Pressable>
            </Fragment>
          ))}
        </Slab>
      </Box>
      {/* inside this sheet, so iOS opens it on top of it */}
      <TranslationSheet visible={visible && picking} onClose={() => setPicking(false)} />
    </BottomSheet>
  )
}

/** The chapter picker: a grid of chapter numbers for one book, in the same white card style. */
export function ChapterSheet({
  bookId,
  onClose,
  onPick,
}: {
  bookId: string | null
  onClose: () => void
  onPick: (chapter: number) => void
}) {
  const u = useDesignScale()
  const { bottom } = useSafeAreaInsets()
  // Keep the last book while the sheet slides out.
  const book = bookId ? getBook(bookId) : null
  return (
    <BottomSheet
      visible={!!bookId}
      onClose={onClose}
      height={360}
      label={book ? `${book.name} chapters` : 'Chapters'}
      testID="chapter-sheet"
    >
      <Box x={16} y={24}>
        <Txt size={13} weight={700} color={qc.text}>
          {book?.name ?? ' '}
        </Txt>
        <Txt size={9.5} weight={600} color={sc.dim}>
          Pick a chapter
        </Txt>
      </Box>
      <Box x={0} y={LIST} w={299} style={{ bottom: 0 }}>
        <SoftScroll
          testID="chapter-list"
          color={sc.sheet}
          contentContainerStyle={{
            paddingHorizontal: 16 * u,
            paddingBottom: 24 * u + bottom,
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 7 * u,
          }}
        >
          {Array.from({ length: book?.chapters ?? 0 }, (_, i) => i + 1).map((n) => (
            <Pressable
              key={n}
              testID={`chapter-${n}`}
              onPress={() => onPick(n)}
              accessibilityRole="button"
              accessibilityLabel={`Chapter ${n}`}
            >
              <Slab w={CHAPTER} h={34} radius={10} bg={qc.white} edge={qc.cardEdge} lift={2}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt size={11} weight={700} color={qc.text}>
                    {n}
                  </Txt>
                </View>
              </Slab>
            </Pressable>
          ))}
        </SoftScroll>
      </Box>
    </BottomSheet>
  )
}

/** Browse all: every plan with its own Start (or Continue) button. */
export function BrowseSheet({
  visible,
  onClose,
  activeId,
  done,
  onOpen,
  onStart,
}: {
  visible: boolean
  onClose: () => void
  activeId: string | null
  /** Completed days per plan id. */
  done: Record<string, number>
  onOpen: (id: string) => void
  onStart: (plan: Plan) => void
}) {
  const u = useDesignScale()
  const { bottom } = useSafeAreaInsets()
  const plans = usePlans()
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      height={410}
      label="All plans"
      testID="browse-sheet"
    >
      <Box x={16} y={24}>
        <Txt size={13} weight={700} color={qc.text}>
          All plans
        </Txt>
        <Txt size={9.5} weight={600} color={sc.dim}>
          One plan at a time. Switching keeps your progress.
        </Txt>
      </Box>
      <Box x={0} y={LIST} w={299} style={{ bottom: 0 }}>
        <SoftScroll
          color={sc.sheet}
          testID="browse-list"
          contentContainerStyle={{
            paddingHorizontal: 16 * u,
            paddingBottom: 24 * u + bottom,
            gap: 8 * u,
          }}
        >
          {plans.map((plan) => {
            const on = activeId === plan.id
            const n = done[plan.id] ?? 0
            return (
              <Pressable
                key={plan.id}
                testID={`browse-${plan.id}`}
                onPress={() => onOpen(plan.id)}
                accessibilityRole="button"
                accessibilityLabel={`${plan.title}, ${planSubtitle(plan)}`}
              >
                <Slab w={267} h={62} radius={14} bg={qc.white} edge={qc.cardEdge} lift={2}>
                  <Box x={10} y={13}>
                    <Slab
                      w={36}
                      h={36}
                      radius={12}
                      bg={sc.plans[plan.icon].band}
                      edge={sc.edge14}
                      lift={2}
                    >
                      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                        <PlanGlyph kind={plan.icon} size={20 * u} />
                      </View>
                    </Slab>
                  </Box>
                  <Box x={56} y={13}>
                    <Txt size={10.5} weight={700} color={qc.text}>
                      {plan.title}
                    </Txt>
                    <Txt size={8.5} weight={500} color={sc.muted}>
                      {n ? `${n} of ${plan.days.length} days · ` : ''}
                      {planSubtitle(plan)}
                    </Txt>
                  </Box>
                  <Box x={199} y={17}>
                    <GreenButton
                      testID={`start-${plan.id}`}
                      label={on ? 'Active' : n ? 'Continue' : 'Start'}
                      w={58}
                      h={28}
                      done={on}
                      onPress={() => onStart(plan)}
                    />
                  </Box>
                </Slab>
              </Pressable>
            )
          })}
        </SoftScroll>
      </Box>
    </BottomSheet>
  )
}

/** "Switch plans?": starting a plan while another is active asks first. */
export function SwitchSheet({
  to,
  from,
  onCancel,
  onConfirm,
}: {
  to: Plan | null
  from: Plan | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const u = useDesignScale()
  return (
    <BottomSheet
      visible={!!to}
      onClose={onCancel}
      height={190}
      label="Switch plans"
      testID="switch-sheet"
    >
      <Box x={16} y={26} w={267}>
        <Txt size={13} weight={700} color={qc.text}>
          Switch to {to?.title ?? ' '}?
        </Txt>
        <Txt size={10} weight={500} color={sc.dim} lineHeight={14}>
          {from ? `${from.title} stays saved. You can pick it up again any time.` : ' '}
        </Txt>
      </Box>
      <Box x={16} y={100} w={267} style={{ flexDirection: 'row', gap: 10 * u }}>
        <GreenButton
          testID="switch-confirm"
          label="Switch"
          w={130}
          h={34}
          size={11}
          onPress={onConfirm}
        />
        <Slab
          w={127}
          h={34}
          radius={10}
          bg={qc.button}
          edge={qc.buttonEdge}
          lift={3}
          onPress={onCancel}
          label="Keep my plan"
        >
          <Txt size={11} weight={600} color={qc.buttonText}>
            Keep my plan
          </Txt>
        </Slab>
      </Box>
    </BottomSheet>
  )
}

/** The circle's next study, for its owner. `ask`: with a question first (Settings). It closes once the pick is saved. */
export function NextStudySheet({
  visible,
  onClose,
  cs,
  ask,
}: {
  visible: boolean
  onClose: () => void
  cs: CircleStudy
  ask?: boolean
}) {
  const u = useDesignScale()
  const { bottom } = useSafeAreaInsets()
  const studies = useStudies()
  const start = useStartStudy(cs.circle_id)
  const on = cs.next?.study_id ?? (isOver(cs) ? undefined : cs.study_id)
  const busy = useRef(false) // known before the next render: a double tap is one question and one pick
  const free = () => void (busy.current = false)
  const save = (s: Study) =>
    start.mutate(s.id, {
      onSuccess: onClose,
      onError: (e) => Alert.alert('Could not save', errorText(e)),
      onSettled: free,
    })
  const pick = (s: Study) => {
    if (busy.current) return
    busy.current = true
    if (ask)
      Alert.alert(
        `Change to ${s.title}?`,
        `${daysIn(cs) <= cs.study.total_days ? 'Today’s reading stays, then it starts at day 1. ' : ''}Everyone keeps their finished days, and the streak goes on.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: free },
          { text: 'Change', onPress: () => save(s) },
        ],
        { onDismiss: free },
      )
    else save(s)
  }
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      height={330}
      label="The next study"
      testID="next-study-sheet"
    >
      <Box x={16} y={24}>
        <Txt size={13} weight={700} color={qc.text} accessibilityRole="header">
          The next study
        </Txt>
      </Box>
      <Box x={0} y={50} w={299} style={{ bottom: 0 }}>
        <SoftScroll
          color={sc.sheet}
          contentContainerStyle={{
            paddingHorizontal: 16 * u,
            paddingBottom: 24 * u + bottom,
            gap: 9 * u,
          }}
        >
          {studies.data?.map((s) => (
            <Slab
              key={s.id}
              testID={`study-${s.slug}`}
              w={267}
              h={64}
              radius={14}
              bg={qc.white}
              edge={qc.cardEdge}
              lift={2}
              onPress={() => pick(s)}
              disabled={start.isPending || s.id === on}
              label={`${s.title}, ${s.total_days} days. ${s.description}`}
            >
              <View style={{ width: 243 * u, gap: 2 * u }}>
                <Txt size={11} weight={700} color={qc.text} numberOfLines={1}>
                  {s.title} · {s.total_days} days
                </Txt>
                <Txt size={9} weight={500} color={sc.muted} numberOfLines={2}>
                  {s.description}
                </Txt>
              </View>
            </Slab>
          ))}
          {studies.isPending && <RowSkeleton count={3} avatar={0} />}
          {studies.isError && !studies.data && (
            <Failed text="We couldn’t load the studies." onRetry={() => void studies.refetch()} />
          )}
        </SoftScroll>
      </Box>
    </BottomSheet>
  )
}
