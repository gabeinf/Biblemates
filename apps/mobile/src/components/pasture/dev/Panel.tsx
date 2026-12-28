/**
 * Development only: moves the time on a copy of the farm. On another date quests, Today and the season move along, on this phone only,
 * until the app loads again.
 * PastureGame requires it under __DEV__, so no release has it.
 */
import { useEffect, useState } from 'react'
import { Pressable, View, type GestureResponderEvent } from 'react-native'
import { reloadAppAsync } from 'expo'
import { DAWN } from '@biblemates/pasture'
import { isPreview, now, preview } from '../../../lib/clock'
import { refreshQuests } from '../../../lib/quest-store'
import { refreshSessions } from '../../../lib/session-store'
import { refreshToday } from '../../../lib/today-store'
import { hudColors as c } from '../../../theme/pasture/hud'
import { clockText } from '../hud/rail'
import { DevPro } from '../../DevPro'
import { Label } from '../hud/shared'
import { useStage } from '../stage'
import { endTest, farmDay, hour, testFarm, time, useUi } from '../store'

const DAYS = [1, 2, 3, 4, 5, 6, 7]
const WIDE = 220
/** A quarter of an hour. */
const STEP = 0.25

/** `h` on the farm day that is `days` after this one. A farm day runs from dawn to dawn. */
export const timeAt = (h: number, days = 0) =>
  (farmDay() + days) * 24 + DAWN + ((h - DAWN + 24) % 24)

const HOUR = 3_600_000
/** Hours since 1970 on a clock on the wall here. */
const onWall = (d: Date) => d.getTime() / HOUR - d.getTimezoneOffset() / 60
const dateOf = (h: number) => Math.floor(h / 24)

function go(t: number) {
  testFarm(t)
  const real = onWall(new Date())
  if (!isPreview() && dateOf(t) === dateOf(real)) return // another hour of today is the farm's alone
  preview((t - real) * HOUR)
  refreshQuests()
  refreshToday()
  refreshSessions()
}
function back() {
  endTest()
  if (isPreview()) void reloadAppAsync()
}

export function DevPanel({ focused }: { focused: boolean }) {
  const { u, top } = useStage()
  const test = useUi((s) => s.test)
  const over = useUi((s) => !s.sheet && (!!s.scene || !!s.ride))
  const [open, setOpen] = useState(false)
  const [h, setH] = useState(21)
  // leaving the tab puts the real farm back
  useEffect(() => {
    if (focused && isPreview()) testFarm(onWall(now()))
    return endTest
  }, [focused])

  const at = clockText(h)
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 10 * u,
        top: (150 + top) * u,
        gap: 6 * u,
        zIndex: over ? 1 : 0,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Test panel"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setH((Math.round(hour() / STEP) * STEP) % 24)
          setOpen(!open)
        }}
        hitSlop={10 * u}
        style={{
          alignSelf: 'flex-start',
          paddingHorizontal: 9 * u,
          paddingVertical: 5 * u,
          borderRadius: 9 * u,
          backgroundColor: test ? c.badge : c.tip,
        }}
      >
        <Label size={10} color={c.white}>
          {test ? 'TEST FARM' : 'DEV'}
        </Label>
      </Pressable>
      {open && (
        <View
          style={{
            width: (WIDE + 20) * u,
            padding: 10 * u,
            gap: 8 * u,
            borderRadius: 14 * u,
            backgroundColor: c.white,
          }}
        >
          <DevPro />
          <Label size={12}>{at}</Label>
          <Slider value={h} label={at} onChange={setH} />
          <Row>
            <Do label={`Set ${at}`} go={() => go(timeAt(h))} />
            <Do label="Next day" go={() => go(time() + 24)} />
          </Row>
          <Do label={`Skip to ${at} tomorrow`} go={() => go(timeAt(h, 1))} />
          <Label size={10}>Days away</Label>
          <Row>
            {DAYS.map((n) => (
              <Do
                key={n}
                label={String(n)}
                says={`${n} days away`}
                go={() => go(time() + 24 * n)}
              />
            ))}
          </Row>
          {isPreview() && (
            <Label size={10}>Quests, Today and the season too. Nothing is saved or sent.</Label>
          )}
          {(!!test || isPreview()) && <Do label="Back to real time" go={back} />}
        </View>
      )}
    </View>
  )
}

function Row({ children }: { children: React.ReactNode }) {
  const { u } = useStage()
  return <View style={{ flexDirection: 'row', gap: 5 * u }}>{children}</View>
}

function Do({ label, says = label, go }: { label: string; says?: string; go: () => void }) {
  const { u } = useStage()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={says}
      onPress={go}
      style={({ pressed }) => ({
        flexGrow: 1,
        minHeight: 30 * u,
        paddingHorizontal: 6 * u,
        borderRadius: 8 * u,
        backgroundColor: c.bag,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Label size={10.5} color={c.bagText}>
        {label}
      </Label>
    </Pressable>
  )
}

/** Midnight to midnight. */
function Slider({
  value,
  label,
  onChange,
}: {
  value: number
  label: string
  onChange: (h: number) => void
}) {
  const { u } = useStage()
  const step = (by: number) => onChange((value + by + 24) % 24)
  const drag = (e: GestureResponderEvent) => {
    const part = Math.max(0, Math.min(1, e.nativeEvent.locationX / (WIDE * u)))
    onChange(Math.min(24 - STEP, Math.round((part * 24) / STEP) * STEP))
  }
  return (
    <View
      testID="hour-slider"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Hour"
      accessibilityValue={{ text: label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={drag}
      onResponderMove={drag}
      style={{ width: WIDE * u, height: 30 * u, justifyContent: 'center' }}
    >
      <View
        pointerEvents="none"
        style={{ height: 6 * u, borderRadius: 3 * u, backgroundColor: c.barTrack }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: ((value / 24) * WIDE - 9) * u,
          width: 18 * u,
          height: 18 * u,
          borderRadius: 9 * u,
          backgroundColor: c.barFill,
        }}
      />
    </View>
  )
}
