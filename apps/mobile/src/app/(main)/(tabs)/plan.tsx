import { useCallback } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import Svg, { Line } from 'react-native-svg'
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular'
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium'
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold'
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold'
import { Rubik_800ExtraBold_Italic } from '@expo-google-fonts/rubik/800ExtraBold_Italic'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TabErrorBoundary } from '../../../components/TabError'
import { Book } from '../../../components/quests/icons'
import { Box, OutlinedTitle, Slab, Txt } from '../../../components/quests/parts'
import { Back, Check, DoneMark, PlanScene } from '../../../components/study/icons'
import { GreenButton, RewardPill, Toast, useToast } from '../../../components/study/parts'
import { LambView } from '../../../components/ui/LambView'
import { useDesignScale } from '../../../hooks/use-design-scale'
import { usePlanStarter } from '../../../hooks/use-plan-starter'
import { useReadingView } from '../../../hooks/use-reading-state'
import { getPlan, nextPlanDay, passageLabel, planDay } from '../../../lib/plans'
import { activePlanId, todaysReading } from '../../../lib/reading-state'
import { qc } from '../../../theme/quests'
import { sc } from '../../../theme/study'

export { TabErrorBoundary as ErrorBoundary }

/** A plan's detail: today's reading card and the dotted path of days. It is a hidden tab so the bar stays up with Study lit. */
export default function PlanDetail() {
  const u = useDesignScale()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const focused = useIsFocused()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const plan = getPlan(id)
  const view = useReadingView()
  const starter = usePlanStarter()
  const toast = useToast()
  const [fontsReady, fontError] = useFonts({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
    Rubik_800ExtraBold_Italic,
  })
  const now = new Date() // read each render: the tab stays mounted past midnight

  const back = useCallback(() => router.navigate('/study'), [router])
  const open = useCallback(
    (day: number) => {
      const p = plan && planDay(plan, day)
      if (!p) return
      router.push({
        pathname: '/reader',
        params: {
          book: p.bookId,
          chapter: String(p.chapter),
          ...(p.verseStart ? { vs: String(p.verseStart), ve: String(p.verseEnd) } : {}),
        },
      })
    },
    [plan, router],
  )

  if (!fontsReady && !fontError) return <View style={{ flex: 1, backgroundColor: sc.panel }} />
  if (!plan)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: sc.panel,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12 * u,
        }}
      >
        <Txt size={12} weight={700} color={qc.text}>
          We couldn’t find that plan.
        </Txt>
        <GreenButton label="Back to Study" w={110} h={30} onPress={back} />
      </View>
    )

  const total = plan.days.length
  const progress = view.plans[plan.id]
  const completed = progress?.completed ?? []
  const active = activePlanId(view) === plan.id
  const t = active ? todaysReading(view, now) : null
  const current = (active ? t?.day : null) ?? nextPlanDay(plan, completed) // the day the card is about
  const doneToday = !!t?.doneToday
  const finished = current === null
  const shownDay = current ?? total
  const start = Math.max(1, Math.min(shownDay - 2, total - 5))
  const end = Math.min(total, start + 5)
  const days = Array.from({ length: end - start + 1 }, (_, i) => start + i)
  const state = (n: number) => (completed.includes(n) ? 'd' : active && n === current ? 't' : '')
  const chip = active || completed.length ? `${completed.length} of ${total} days` : `${total} days`
  const label = doneToday
    ? 'DONE TODAY'
    : finished
      ? 'FINISHED'
      : active
        ? 'TODAY’S READING'
        : completed.length
          ? 'PICK UP HERE'
          : 'START HERE'
  const sub = doneToday
    ? `Day ${current} complete. See you tomorrow.`
    : finished
      ? `All ${total} days done.`
      : `About ${plan.minutes} min`
  const doneCard = doneToday || finished

  const onPlayRow = (n: number) => {
    if (!active) return toast.show('Start this plan to read it.')
    if (state(n) || n === current) return open(n)
    toast.show(`Finish day ${n - 1} first.`)
  }

  return (
    <View style={{ flex: 1, backgroundColor: sc.panel }} testID="plan-screen">
      {focused && <StatusBar style="light" />}
      <ScrollView
        contentContainerStyle={{ height: insets.top + 566 * u }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: insets.top, backgroundColor: sc.cover }} />
        <View style={{ flex: 1 }}>
          <Box x={0} y={0}>
            <PlanScene width={299 * u} height={170 * u} />
          </Box>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 160 * u,
              bottom: 0,
              borderTopLeftRadius: 16 * u,
              borderTopRightRadius: 16 * u,
              backgroundColor: sc.panel,
            }}
          />
          <Box x={12} y={14}>
            <Slab
              w={30}
              h={30}
              radius={15}
              bg={qc.white}
              edge={sc.edge20}
              lift={2}
              onPress={back}
              label="Back to Study"
            >
              <Back size={14 * u} />
            </Slab>
          </Box>
          <Box x={0} y={20} w={299} rise={0} pointerEvents="none" style={{ alignItems: 'center' }}>
            <View
              style={{
                backgroundColor: qc.chip,
                borderRadius: 99,
                paddingVertical: 3 * u,
                paddingHorizontal: 10 * u,
              }}
            >
              <Txt testID="plan-chip" size={10} weight={700} color={qc.white}>
                {chip}
              </Txt>
            </View>
          </Box>
          <Box x={0} y={46} w={299} rise={1} pointerEvents="none" style={{ alignItems: 'center' }}>
            <View style={{ alignSelf: 'center' }}>
              <OutlinedTitle size={21}>{plan.title.toUpperCase()}</OutlinedTitle>
            </View>
          </Box>
          <Box x={16} y={96} w={150} rise={2}>
            <Txt
              size={10}
              weight={600}
              color={qc.white}
              lineHeight={13}
              style={{
                textShadowColor: qc.subShadow,
                textShadowOffset: { width: 0, height: 1 * u },
                textShadowRadius: 2 * u,
              }}
            >
              {plan.blurb}
            </Txt>
          </Box>
          <Box x={188} y={78} w={96} h={86}>
            <LambView view="front" look="default" size={96 * u} mood="happy" />
          </Box>

          <Box x={12} y={172} rise={2}>
            <Slab
              testID="today-card"
              w={275}
              h={84}
              radius={14}
              bg={doneCard ? qc.doneBg : qc.white}
              edge={qc.cardEdge}
              lift={2}
            >
              <Box
                x={10}
                y={12}
                w={36}
                h={36}
                style={{
                  borderRadius: 12 * u,
                  backgroundColor: qc.tileBook,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Book size={20 * u} />
              </Box>
              <Box x={56} y={10}>
                <Txt
                  testID="today-label"
                  size={7.5}
                  weight={700}
                  color={sc.indigo}
                  style={{ letterSpacing: 7.5 * u * 0.07 }}
                >
                  {label}
                </Txt>
              </Box>
              <Box x={56} y={21}>
                <Txt size={12} weight={700} color={qc.text}>
                  {finished
                    ? plan.title
                    : `Day ${current} · ${passageLabel(plan.days[(current ?? 1) - 1])}`}
                </Txt>
              </Box>
              <Box x={56} y={37}>
                <Txt testID="today-sub" size={9} weight={500} color={sc.dim}>
                  {sub}
                </Txt>
              </Box>
              {!doneCard && (
                <>
                  <Box x={56} y={56}>
                    <RewardPill text="+15 seeds" />
                  </Box>
                  <Box x={201} y={44}>
                    <GreenButton
                      testID="today-read"
                      label={active ? 'Read' : 'Start'}
                      w={64}
                      h={30}
                      onPress={() =>
                        active
                          ? open(current ?? 1)
                          : starter.request(plan, () => open(current ?? 1))
                      }
                    />
                  </Box>
                </>
              )}
              {doneCard && (
                <Box x={233} y={40} accessibilityLabel="Done">
                  <DoneMark size={30 * u} />
                </Box>
              )}
            </Slab>
          </Box>

          <Box x={14} y={266} rise={3}>
            <Txt size={11.5} weight={700} color={sc.heading}>
              Your days
            </Txt>
          </Box>
          <Box x={12} y={288} w={275} h={days.length * 40} rise={4} testID="day-list">
            <Svg
              width={275 * u}
              height={days.length * 40 * u}
              style={{ position: 'absolute', left: 0, top: 0 }}
            >
              <Line
                x1={22 * u}
                y1={12 * u}
                x2={22 * u}
                y2={(days.length * 40 - 28) * u}
                stroke={sc.dot}
                strokeWidth={3 * u}
                strokeLinecap="butt"
                strokeDasharray={`${3 * u} ${3 * u}`}
              />
            </Svg>
            {days.map((n, i) => {
              const s = state(n)
              const p = plan.days[n - 1]
              return (
                <Pressable
                  key={n}
                  testID={`day-${n}`}
                  onPress={() => onPlayRow(n)}
                  accessibilityRole="button"
                  accessibilityLabel={`Day ${n}, ${passageLabel(p)}, ${s === 'd' ? 'done' : s === 't' ? 'today' : 'not yet'}`}
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: i * 40 * u,
                    height: 34 * u,
                  }}
                >
                  <View
                    style={{
                      position: 'absolute',
                      left: 8.5 * u,
                      top: 4.5 * u,
                      width: 25 * u,
                      height: 25 * u,
                      borderRadius: 12.5 * u,
                      backgroundColor: s === 'd' ? sc.green : qc.white,
                      borderWidth: 2.5 * u,
                      borderColor: s === 'd' ? sc.green : s === 't' ? qc.gold : sc.node,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {s === 'd' && <Check size={10 * u} />}
                  </View>
                  {s ? (
                    <View
                      style={{
                        position: 'absolute',
                        left: 44 * u,
                        right: 0,
                        top: 2 * u,
                        height: 34 * u,
                        borderRadius: 12 * u,
                        backgroundColor: qc.cardEdge,
                      }}
                    />
                  ) : null}
                  <View
                    style={{
                      position: 'absolute',
                      left: 44 * u,
                      right: 0,
                      top: 0,
                      height: 34 * u,
                      borderRadius: 12 * u,
                      backgroundColor: s ? qc.white : sc.dayRow,
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 12 * u,
                      gap: 8 * u,
                    }}
                  >
                    <Txt size={8.5} weight={700} color={sc.muted} style={{ width: 34 * u }}>
                      Day {n}
                    </Txt>
                    <Txt
                      size={11}
                      weight={600}
                      color={s === 'd' ? sc.muted : qc.text}
                      style={s === 'd' ? { textDecorationLine: 'line-through' } : undefined}
                    >
                      {passageLabel(p)}
                    </Txt>
                    {s === 't' && (
                      <View
                        style={{
                          marginLeft: 'auto',
                          borderRadius: 99,
                          backgroundColor: sc.reward,
                          paddingHorizontal: 8 * u,
                          paddingVertical: 1 * u,
                        }}
                      >
                        <Txt size={8} weight={700} color={sc.rewardText}>
                          Today
                        </Txt>
                      </View>
                    )}
                  </View>
                </Pressable>
              )
            })}
          </Box>
          {total > end && (
            <Box
              x={0}
              y={288 + days.length * 40 + 12}
              w={299}
              rise={5}
              style={{ alignItems: 'center' }}
            >
              <Txt testID="more-days" size={9.5} weight={700} color={sc.link}>
                + {total - end} more days
              </Txt>
            </Box>
          )}
          <Toast text={toast.text} visible={toast.visible} top={212} />
        </View>
      </ScrollView>
      {starter.sheet}
    </View>
  )
}
