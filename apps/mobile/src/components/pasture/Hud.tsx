import { useEffect } from 'react'
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { StatusBar } from 'expo-status-bar'
import { useNavigation } from 'expo-router'
import { hudColors as c } from '../../theme/pasture/hud'
import { Bubbles } from './hud/Bubbles'
import { Energy } from './hud/Energy'
import { Label } from './hud/shared'
import { TabArrow } from './hud/TabArrow'
import { PutAway, Rail, Tip, ToolButton } from './hud/Tools'
import { ChapterBar, Coins, DayChip, GuideCard, Travel } from './hud/Top'
import { GUIDE_TOWN, useStage } from './stage'
import { setUi, useFarm, useUi } from './store'
import { guideStep } from './story/guide'

/** Everything that floats over the world. */
export function Hud({ focused = true }: { focused?: boolean }) {
  const phase = useUi((s) => s.phase)
  const scene = useUi((s) => s.scene?.k)
  // the phone's clock and battery: light on a dark sky and on a story's shade, dark by day and on the morning's pale sky
  const sunrise = useUi((s) => s.scene?.k === 'morning' && !s.scene.paid)
  const shade = !!scene && scene !== 'talk' && scene !== 'morning'
  const dark = !sunrise && (shade || phase === 'eve' || phase === 'late')
  useScreenStatusBar(focused, dark)
  return (
    <>
      {focused && <StatusBar style={dark ? 'light' : 'dark'} />}
      <Floating focused={focused} />
      <Line />
    </>
  )
}

/**
 * iOS reads the status bar from the stack screen, not from `<StatusBar>`: the app is built with per-screen control.
 * The tab's parent is that screen; on leaving it goes back to the app's dark.
 */
function useScreenStatusBar(focused: boolean, dark: boolean) {
  const navigation = useNavigation()
  useEffect(() => {
    const screen = focused ? navigation.getParent() : undefined
    if (!screen) return
    const set = (statusBarStyle: 'light' | 'dark') =>
      screen.setOptions({ statusBarStyle } as object)
    set(dark ? 'light' : 'dark')
    return () => set('dark')
  }, [focused, dark, navigation])
}

function Floating({ focused }: { focused: boolean }) {
  const stage = useStage()
  const f = useFarm()
  const place = useUi((s) => s.place)
  const rail = useUi((s) => s.rail)
  const locked = useUi((s) => s.locked)
  // a talk leaves the top of the screen in view, dimmed behind its card
  const coop = useUi((s) => s.build?.mode === 'coop')
  const gone = useUi(
    (s) =>
      // the coins just collected fly to the chip
      (!!s.scene && s.scene.k !== 'talk' && !(s.scene.k === 'morning' && s.scene.paid)) ||
      !!s.ride ||
      (!!s.build && s.build.mode !== 'coop'),
  )
  const under = useUi(
    (s) =>
      !!s.sheet ||
      !!s.room ||
      s.scene?.k === 'talk' ||
      (s.scene?.k === 'morning' && !!s.scene.paid),
  )
  const shows = useUi((s) => s.bar)
  // the menu does not wait behind a sheet, a room or a scene
  useEffect(() => {
    if (under || gone) setUi({ rail: false })
  }, [under, gone])
  if (gone) return null
  const { st } = f,
    step = st.intro ? guideStep(f) : null,
    farm = place === 'farm',
    held = farm && st.tool !== 'hand',
    open = farm && rail,
    inset = shows ? stage.bar + 23 : 44
  return (
    <View
      testID="hud"
      pointerEvents={locked ? 'none' : 'box-none'}
      // whatever covers the world also hides this from a screen reader
      accessibilityElementsHidden={under || locked}
      importantForAccessibility={under || locked ? 'no-hide-descendants' : 'auto'}
      style={StyleSheet.absoluteFill}
    >
      {farm && <Bubbles farm={f} />}
      <DayChip farm={f} focused={focused} />
      <Coins value={st.coins} />
      {step ? <GuideCard farm={f} step={step} /> : <ChapterBar farm={f} />}
      {/* placing the coop keeps only what is at the top */}
      {!coop && (
        <>
          <Travel farm={f} guide={!!step} />
          {farm && <Tip farm={f} guide={!!step} bottom={inset} />}
          <ToolButton farm={f} nudge={step?.tool} />
          {held && !open && <PutAway />}
          <Energy farm={f} show={farm && !open && (held || (st.en < 2 && !!st.barn))} />
          <TabArrow farm={f} />
          {open && <Rail farm={f} nudge={step?.tool} />}
        </>
      )}
    </View>
  )
}

/** The one message. */
function Line() {
  const { u, top, bar } = useStage()
  const line = useUi((s) => s.line)
  const town = useUi((s) => s.place) === 'town'
  const room = useUi((s) => s.room)
  const f = useFarm()
  const step = f.st.intro ? guideStep(f) : null
  useEffect(() => {
    // Android reads the live region by itself
    if (line && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(line.text)
  }, [line])
  // a room shows the message in its own card
  if (!line || room) return null
  const low = town || step?.mat === 'well' || (!!step && f.st.g >= GUIDE_TOWN)
  return (
    <Animated.View
      key={line.id}
      entering={FadeIn.duration(250)}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: 14 * u,
        right: 14 * u,
        ...(low
          ? { bottom: Math.max(118, bar + 37) * u }
          : { top: ((step?.mat ? 132 : step ? 106 : 114) + top) * u }),
        paddingVertical: 8 * u,
        paddingHorizontal: 12 * u,
        borderRadius: 13 * u,
        backgroundColor: c.white,
        boxShadow: `0 ${3 * u}px 0 ${c.sayEdge}`,
      }}
    >
      <Label size={10.5} weight={600} line={14} style={{ textAlign: 'center' }}>
        {line.text}
      </Label>
    </Animated.View>
  )
}
