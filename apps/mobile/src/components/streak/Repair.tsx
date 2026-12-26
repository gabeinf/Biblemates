import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useRepair, type RepairEnd } from '../../hooks/use-repair'
import { days } from '../../lib/circle-people'
import { noteShown } from '../../lib/moments'
import {
  askLine,
  mendedLine,
  mender,
  missedLine,
  peopleNow,
  NEW_WALK,
  REPAIR_COINS,
  VERSE,
  type SharedStreak,
} from '../../lib/shared-streak'
import type { SheepMood } from '../../lib/rive-contract'
import { st } from '../../theme/streak'
import { haptic } from '../ui/haptics'
import { LambView } from '../ui/LambView'
import { Txt } from '../quests/parts'
import { BigCrook, BigSlab, FarmCoin, Page } from './parts'

type Phase = 'ask' | 'mended' | 'thanks' | 'lost'

/**
 * A missed day. `start`: it can be repaired (`ask`), a friend has done it (`thanks`), or its time is over (`lost`). A repair that
 * did not go through leaves everything as it was, says so, and can be tried again.
 */
export function Repair({
  s: opened,
  start,
  onDone,
  onPasture,
}: {
  s: SharedStreak
  start: 'ask' | 'thanks' | 'lost'
  onDone: () => void
  onPasture: () => void
}) {
  const u = useDesignScale()
  const repair = useRepair()
  const [s, setS] = useState(opened)
  const [phase, setPhase] = useState<Phase>(start)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const paying = useRef(false)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => void (live.current = false)
  }, [])

  const gifted = s.repairs > 0
  const short = !gifted && s.coins < REPAIR_COINS
  const pay = async () => {
    if (paying.current) return // a double tap
    paying.current = true
    setBusy(true)
    setNote(null)
    const { end, now }: RepairEnd = await repair(s, gifted)
    paying.current = false
    if (!live.current) return // left meanwhile: the streak pages show how it went
    setBusy(false)
    if (now) setS(now)
    if (end === 'failed') {
      haptic.warning()
      return setNote('That didn’t go through. Try again')
    }
    if (end === 'poor') return
    if (end === 'mended' || end === 'beaten') {
      // the next missed day asks for itself
      if (now?.repair) return setNote(end === 'beaten' ? beatenLine(now) : null)
      haptic.success()
      if (now) noteShown({ k: 'mended', s: now })
      return setPhase(end === 'mended' ? 'mended' : 'thanks')
    }
    if (now) noteShown({ k: 'lost', s: now })
    setPhase('lost')
  }

  const mood: SheepMood = phase === 'ask' ? 'sad' : phase === 'lost' ? 'encouraging' : 'proud'
  const bubble = phase === 'ask' ? askLine(s) : phase === 'lost' ? NEW_WALK : mendedLine(s)
  const done = phase === 'mended' || phase === 'thanks'
  const primary = gifted ? 'Use a gifted repair' : `Repair for ${REPAIR_COINS} coins`

  return (
    <Page
      bg={st.sand}
      footer={
        phase !== 'ask' ? (
          <BigSlab label="Continue" onPress={onDone} color={st.buttonInk} edge={st.buttonEdge} />
        ) : (
          <>
            {short ? (
              <BigSlab
                label="Go to the pasture"
                onPress={onPasture}
                color={st.buttonInk}
                edge={st.buttonEdge}
              />
            ) : (
              <BigSlab
                label={primary}
                onPress={pay}
                disabled={busy}
                color={st.buttonInk}
                edge={st.buttonEdge}
              />
            )}
            <BigSlab
              label="Not now"
              onPress={onDone}
              quiet
              color={st.quietInk}
              edge={st.quietEdge}
            />
          </>
        )
      }
    >
      {(sheep) => (
        <>
          {phase === 'ask' && (
            <View
              accessible
              accessibilityLabel={`${s.coins} coins`}
              style={{
                alignSelf: 'flex-end',
                marginRight: 16 * u,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5 * u,
                borderRadius: 99,
                backgroundColor: st.white,
                paddingVertical: 4 * u,
                paddingHorizontal: 10 * u,
              }}
            >
              <FarmCoin size={15} />
              <Txt testID="balance" size={12} weight={700} color={st.ink}>
                {s.coins}
              </Txt>
            </View>
          )}
          <View style={{ width: 275 * u }}>
            <View
              style={{
                minHeight: 56 * u,
                borderRadius: 13 * u,
                backgroundColor: st.bubble,
                paddingVertical: 11 * u,
                paddingHorizontal: 18 * u,
                justifyContent: 'center',
              }}
            >
              <Txt
                testID="moment-title"
                size={14}
                weight={700}
                lineHeight={19}
                color={st.ink}
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
              >
                {bubble}
              </Txt>
            </View>
            <View
              style={{
                position: 'absolute',
                left: 24 * u,
                bottom: -6 * u,
                width: 14 * u,
                height: 14 * u,
                borderRadius: 2 * u,
                backgroundColor: st.bubble,
                transform: [{ rotate: '45deg' }],
              }}
            />
          </View>
          <View style={{ height: sheep * 1.12 * u, width: 200 * u }}>
            <View style={{ position: 'absolute', left: 4 * u, top: 0 }}>
              <BigCrook height={sheep * 1.1} mended={done} />
            </View>
            <View style={{ position: 'absolute', right: 6 * u, bottom: 0 }}>
              <LambView view="front" look="default" size={sheep * 0.84 * u} mood={mood} />
            </View>
          </View>
          <View
            style={{
              alignItems: 'center',
              gap: 4 * u,
              paddingHorizontal: 20 * u,
              minHeight: 66 * u,
            }}
          >
            {phase === 'ask' && (
              <>
                <Line bold>{missedLine(s)}</Line>
                {short && (
                  <Line>{`You have ${s.coins} coins, and a repair is ${REPAIR_COINS}.`}</Line>
                )}
                {short && !peopleNow(s).alone && <Line>Anyone in your circle can repair it.</Line>}
                {note && (
                  <Txt
                    testID="repair-error"
                    size={11.5}
                    weight={600}
                    lineHeight={15}
                    color={st.error}
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    style={{ textAlign: 'center' }}
                  >
                    {note}
                  </Txt>
                )}
              </>
            )}
            {phase === 'lost' && (
              <>
                <Line bold>{`Day ${Math.max(1, s.n)}`}</Line>
                <Line>{`Your best streak, ${days(s.best)}, is still yours.`}</Line>
              </>
            )}
            {phase === 'thanks' && s.fixed && !s.fixed.me && (
              <Line bold>
                {start === 'ask'
                  ? beatenLine(s)
                  : `${mender(s)} repaired it. Thank you, ${mender(s)}!`}
              </Line>
            )}
            {done && (
              <>
                <Line>{VERSE.text}</Line>
                <Line>{`${VERSE.ref}, KJV`}</Line>
              </>
            )}
          </View>
        </>
      )}
    </Page>
  )
}

const beatenLine = (s: SharedStreak) =>
  `${mender(s)} had already mended it. You keep what you have.`

function Line({ children, bold }: { children: string; bold?: boolean }) {
  return (
    <Txt
      size={bold ? 13 : 11.5}
      weight={bold ? 700 : 500}
      lineHeight={bold ? 17 : 15}
      color={bold ? st.ink : st.muted}
      style={{ textAlign: 'center' }}
    >
      {children}
    </Txt>
  )
}
