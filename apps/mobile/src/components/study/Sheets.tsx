import { Fragment, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { getBook } from '../../constants/books'
import { PLANS, planSubtitle, type Plan } from '../../lib/plans'
import { SeedIcon } from '../ui/SeedIcon'
import { Book, Flame, Spark } from '../quests/icons'
import { useMyLook } from '../../lib/look-store'
import { days } from '../../lib/circle-people'
import { useRewardState } from '../../lib/rewards'
import { Box, Slab, Txt } from '../quests/parts'
import { SheepPfp } from '../SheepPfp'
import { Bell, Chev, Gear, PlanGlyph } from './icons'
import { BottomSheet, GreenButton } from './parts'
import { TranslationSheet } from './TranslationSheet'
import { useTranslation } from '../../lib/reader-prefs'
import { qc } from '../../theme/quests'
import { sc } from '../../theme/study'

type Row = {
  id: string
  tile: string
  icon: ReactNode
  label: string
  value?: string
  onPress?: () => void
}

/** The profile sheet (replaces the Me tab): your page, four numbers, and the rows that open the other screens. */
export function ProfileSheet({
  visible,
  onClose,
  streak,
  seeds,
  flock,
  chapters,
  reminder,
  onGo,
}: {
  visible: boolean
  onClose: () => void
  /** A number left out is not known yet: its place stays blank. */
  streak?: number | null
  seeds?: number | null
  flock?: number
  chapters?: number
  reminder: string
  onGo: (to: '/streak' | '/seeds' | '/quests?tab=season' | '/profile') => void
}) {
  const u = useDesignScale()
  const look = useMyLook()
  const { on: gifts } = useRewardState()
  const translation = useTranslation()
  const [picking, setPicking] = useState(false)
  const go = (to: Parameters<typeof onGo>[0]) => () => {
    onClose()
    onGo(to)
  }
  const rows: Row[] = [
    {
      id: 'streak',
      tile: qc.tileBook,
      icon: <Flame size={15 * u} />,
      label: 'Streak',
      value: streak == null ? undefined : days(streak),
      onPress: go('/streak'),
    },
    ...(gifts
      ? [
          {
            id: 'shop',
            tile: sc.tileSeed,
            icon: <SeedIcon size={15 * u} />,
            label: 'Gifts',
            onPress: go('/seeds'),
          },
        ]
      : []),
    {
      id: 'season',
      tile: qc.tileAnswer,
      icon: <Spark size={15 * u} />,
      label: 'Season',
      onPress: go('/quests?tab=season'),
    },
    {
      id: 'reminders',
      tile: sc.close,
      icon: <Bell size={15 * u} />,
      label: 'Reminders',
      value: reminder,
      onPress: go('/profile'),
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
    {
      id: 'settings',
      tile: sc.close,
      icon: <Gear size={15 * u} />,
      label: 'Settings',
      onPress: go('/profile'),
    },
  ]
  const stats = [
    { id: 'streak', icon: <Flame size={16 * u} />, n: streak, label: 'STREAK' },
    ...(gifts ? [{ id: 'seeds', icon: <SeedIcon size={16 * u} />, n: seeds, label: 'SEEDS' }] : []),
    { id: 'flock', icon: <SheepPfp look={look} size={16 * u} />, n: flock, label: 'FLOCK' },
    { id: 'chapters', icon: <Book size={16 * u} />, n: chapters, label: 'CHAPTERS' },
  ]
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      height={410}
      label="Your profile"
      testID="profile-sheet"
    >
      <Box x={16} y={22} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
        <View style={{ borderRadius: 24.5 * u, borderWidth: 2.5 * u, borderColor: qc.gold }}>
          <SheepPfp look={look} size={44 * u} />
        </View>
        <View>
          <Txt size={13} weight={700} color={qc.text}>
            Your shepherd page
          </Txt>
          <Txt testID="profile-streak-line" size={9.5} weight={600} color={sc.orange}>
            {streak == null ? ' ' : `${streak} day streak`}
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
      <Box x={16} y={80} w={267} style={{ flexDirection: 'row', gap: 7 * u }}>
        {stats.map((s) => (
          <View
            key={s.id}
            testID={`stat-${s.id}`}
            accessible
            accessibilityLabel={`${s.n ?? ''} ${s.label.toLowerCase()}`.trim()}
            style={{ flex: 1 }}
          >
            <Slab
              w={(267 - 7 * (stats.length - 1)) / stats.length}
              h={52}
              radius={12}
              bg={qc.white}
              edge={qc.cardEdge}
              lift={2}
            >
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 * u }}>
                {s.icon}
                <Txt size={12} weight={700} color={qc.text} lineHeight={14}>
                  {s.n === null ? '–' : (s.n ?? ' ')}
                </Txt>
                <Txt size={7.5} weight={700} color={sc.statLabel}>
                  {s.label}
                </Txt>
              </View>
            </Slab>
          </View>
        ))}
      </Box>
      <Box x={16} y={146} w={267}>
        <Slab w={267} h={rows.length * 40} radius={14} bg={qc.white} edge={qc.cardEdge} lift={2}>
          {rows.map((r, i) => (
            <Fragment key={r.id}>
              <Pressable
                testID={`profile-${r.id}`}
                onPress={r.onPress}
                disabled={!r.onPress}
                accessibilityRole={r.onPress ? 'button' : 'text'}
                accessibilityLabel={r.value ? `${r.label}, ${r.value}` : r.label}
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
                <Txt size={10.5} weight={600} color={qc.text}>
                  {r.label}
                </Txt>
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
      <Box x={0} y={62} w={299} h={298}>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 16 * u,
            paddingBottom: 24 * u,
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
              <Slab w={(267 - 35) / 6} h={34} radius={10} bg={qc.white} edge={qc.cardEdge} lift={2}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt size={11} weight={700} color={qc.text}>
                    {n}
                  </Txt>
                </View>
              </Slab>
            </Pressable>
          ))}
        </ScrollView>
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
      <Box x={16} y={62} w={267} style={{ gap: 8 * u }}>
        {PLANS.map((plan) => {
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
                    bg={sc.plans[plan.id].band}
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
