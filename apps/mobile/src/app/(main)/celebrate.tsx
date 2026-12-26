import { useEffect, useState } from 'react'
import { useReducedMotion } from 'react-native-reanimated'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { CelebrationScaffold, Chibi, haptic, LambView, type Tile } from '../../components/ui'
import {
  useCircle,
  useCircleStudy,
  useCompletions,
  useMembers,
  useMixedToday,
  useSeedsEarnedToday,
  useStreak,
} from '../../hooks/queries'
import { useUserId } from '../../hooks/use-auth-context'
import { formatRef } from '../../constants/books'
import { currentDay, currentDayNumber, isDayDone } from '../../lib/study-day'
import { circleNow } from '../../lib/circle-people'
import { celebrationClosed, celebrationMood } from '../../lib/celebrations'
import { IN_BAG, useRewardState } from '../../lib/rewards'
import { answerPushPriming, shouldPrimePush } from '../../services/notifications'
import { PushPrimingSheet } from '../../components/PushPrimingSheet'

const COUNT_MS = 700
const MAX_STEPS = 14

/** 0 → `target` in even steps: a light tick per step, success on the last. Reduce Motion: `target` at once, one success. */
function useSeedCount(target: number) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(reduce ? target : 0)
  useEffect(() => {
    if (reduce) {
      haptic.success()
      return
    }
    const steps = Math.min(target, MAX_STEPS)
    let i = 0
    const timer = setInterval(() => {
      i += 1
      setN(Math.round((target * i) / steps))
      if (i >= steps) {
        clearInterval(timer)
        haptic.success()
      } else haptic.tap()
    }, COUNT_MS / steps)
    return () => clearInterval(timer)
  }, [reduce, target])
  return n
}

function SeedsPhase({ seeds, onContinue }: { seeds: number; onContinue: () => void }) {
  const { on } = useRewardState()
  const count = useSeedCount(seeds)
  return (
    <CelebrationScaffold
      silent
      lamb={<LambView view="front" look="default" size={140} mood={celebrationMood('seeds')} />}
      eyebrow={on ? 'Mixed seeds earned' : 'Seeds earned'}
      headline={`+${count}`}
      body={on ? `${IN_BAG}.` : 'For showing up today.'}
      primary={{ label: 'Continue', onPress: onContinue }}
    />
  )
}

/**
 * Full-screen success moment. `kind=checkin`: I just marked today's reading read (after
 * `useMarkDayComplete`): congrats first, then a seeds phase, then the Pasture tab. `kind=study`: the whole circle finished the study (activity `milestone`).
 */
export default function Celebrate() {
  const router = useRouter()
  const { kind } = useLocalSearchParams<{ kind?: string }>()
  const userId = useUserId()
  const circle = useCircle()
  const members = useMembers(circle.id)
  const cs = useCircleStudy(circle.id)
  const completions = useCompletions(cs.data?.id)

  const { on } = useRewardState()
  const mixed = useMixedToday(on).data
  const old = useSeedsEarnedToday(!on).data
  const seeds = (on ? mixed : old) ?? 0
  const memberList = members.data ?? []
  const done = completions.data ?? []
  const day = cs.data ? currentDay(cs.data) : undefined
  const dayNumber = cs.data ? currentDayNumber(cs.data) : undefined
  const now = circleNow(
    memberList.map((m) => ({
      id: m.user_id,
      name: m.profile?.display_name ?? null,
      in: !!dayNumber && isDayDone(done, m.user_id, dayNumber),
    })),
    userId,
  )
  // only a server without the shared streak still comes here for a check-in
  const streak = useStreak(done.filter((c) => c.user_id === userId).map((c) => c.completed_at)) ?? 0
  const shown = kind === 'study' ? 'study' : 'checkin'
  useEffect(() => () => celebrationClosed(shown), [shown])
  const [phase, setPhase] = useState<'congrats' | 'seeds'>('congrats')
  const [primeable, setPrimeable] = useState(false)
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (shown === 'checkin') shouldPrimePush().then(setPrimeable, () => {})
  }, [shown])
  const leave = () => router.dismissTo('/pasture')
  // First completed day: ask (our sheet first) before leaving, once.
  const toPasture = () => (primeable ? setAsking(true) : leave())
  const onAnswer = (yes: boolean) => {
    setAsking(false)
    setPrimeable(false)
    if (userId) answerPushPriming(userId, yes).catch((e) => console.warn('push priming', e))
    leave()
  }
  const onContinue =
    shown === 'checkin' && seeds > 0 && phase === 'congrats' ? () => setPhase('seeds') : toPasture
  const sheet = <PushPrimingSheet visible={asking} onAnswer={onAnswer} />
  if (phase === 'seeds') {
    return (
      <>
        <SeedsPhase seeds={seeds} onContinue={toPasture} />
        {sheet}
      </>
    )
  }

  const tiles: Tile[] = []
  if (kind !== 'study' && streak > 0) tiles.push({ kind: 'streak', label: 'Streak', value: streak })
  if (!now.solo) {
    const value = kind === 'study' ? String(now.seats.length) : `${now.in}/${now.of}`
    tiles.push({
      kind: 'friends',
      label: kind === 'study' ? 'Finished together' : 'Friends read',
      value,
    })
  }

  if (kind === 'study') {
    return (
      <CelebrationScaffold
        lamb={<LambView view="front" look="default" mood={celebrationMood('study')} />}
        eyebrow={circle.name}
        headline="Study complete!"
        body={cs.data ? `${cs.data.study.title}${now.solo ? '' : ', together'}.` : undefined}
        tiles={tiles}
        primary={{ label: 'Continue', onPress: onContinue }}
      />
    )
  }
  return (
    <>
      <CelebrationScaffold
        lamb={<Chibi mood="cheer" sheep={celebrationMood('checkin', streak)} />}
        eyebrow={
          cs.data && day ? `Day ${day.day_number} of ${cs.data.study.total_days}` : undefined
        }
        headline="Faithful today!"
        body={
          day
            ? formatRef({
                bookId: day.book_id,
                chapter: day.chapter,
                verseStart: day.verse_start,
                verseEnd: day.verse_end,
              })
            : undefined
        }
        tiles={tiles}
        primary={{ label: 'Continue', onPress: onContinue }}
      />
      {sheet}
    </>
  )
}
