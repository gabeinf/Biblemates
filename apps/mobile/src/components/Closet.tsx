/**
 * The closet: your sheep, trying things on. The pasture shows it in a sheet over your house (ClosetSheet); everywhere else
 * it is a screen (/sheep-creator). A pick shows at once and is nobody else's business until "Save".
 */
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { BackHandler, Keyboard, Platform, View } from 'react-native'
import { useIsFocused } from 'expo-router'
import { notOwned, useClothes } from '../lib/closet'
import { setMyLook, useMyLook } from '../lib/look-store'
import type { SheepLook } from '../lib/sheepLook'
import { ss } from '../theme/session'
import { sheepColors } from '../theme/sheep'
import { Screen } from './onboarding/Screen'
import { Box, Txt } from './quests/parts'
import { DockButton, TextLink } from './session/parts'
import { Dresser } from './SheepCreator'
import { BottomSheet } from './study/parts'
import { ChunkyButton } from './ui'

/** One visit to the closet. `leave` runs once, after the look is kept or put back. `open`: false while it slides away. */
export function useCloset(leave: () => void, open = true) {
  const saved = useMyLook()
  const focused = useIsFocused()
  // Nothing tried on yet: it follows the saved look, so one that arrives from the server late is not undone.
  const [draft, setDraft] = useState<SheepLook | null>(null)
  const [asking, setAsking] = useState(false)
  const left = useRef(false)
  const then = useRef<(() => void) | null>(null)
  useClothes() // `notOwned` answers from it: the server may take something off while it is being tried on
  const look = draft ? { ...draft, ...notOwned(draft) } : saved
  const next = { ...look, name: look.name.trim() || saved.name }
  const changed = (Object.keys(next) as (keyof SheepLook)[]).some((k) => next[k] !== saved[k])

  const setLook: Dispatch<SetStateAction<SheepLook>> = (to) =>
    setDraft((d) => (typeof to === 'function' ? to(d ?? saved) : to))
  const go = () => {
    left.current = true
    setAsking(false)
    setDraft(null)
    leave()
    then.current?.()
  }
  const save = () => {
    if (left.current) return // a double tap
    if (changed) setMyLook(next)
    go()
  }
  const putBack = () => {
    if (!left.current) go()
  }
  const close = () => {
    if (left.current) return
    Keyboard.dismiss()
    if (changed) setAsking(true)
    else go()
  }
  /** Close, and what comes after it: not before the question about a new look is answered. */
  const closeFor = (next: () => void) => {
    then.current = next
    close()
  }

  const back = useRef(close)
  useEffect(() => {
    back.current = close
  })
  useEffect(() => {
    if (Platform.OS !== 'android' || !open || !focused) return // only Android has a back button
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back.current()
      return true
    })
    return () => sub.remove()
  }, [open, focused])

  return {
    look,
    setLook,
    save,
    putBack,
    close,
    closeFor,
    // never over another screen, if something takes the player there
    asking: asking && focused,
    stay: useCallback(() => {
      then.current = null
      setAsking(false)
    }, []),
  }
}

/** `inSheet`: on a sheet with a handle and a close button of its own. `ride`: takes the player to Tabitha, if that can be now. */
export function Closet({
  closet: { look, setLook, save, putBack, close, closeFor, asking, stay },
  inSheet,
  ride,
}: {
  closet: ReturnType<typeof useCloset>
  inSheet?: boolean
  ride?: () => void
}) {
  return (
    <>
      <Screen
        color={sheepColors.sky}
        padded={false}
        keyboard
        inSheet={inSheet}
        footer={<ChunkyButton label="Save" onPress={save} />}
      >
        <Dresser
          look={look}
          setLook={setLook}
          onClose={inSheet ? undefined : close}
          onVisit={ride && (() => closeFor(ride))}
        />
      </Screen>
      <BottomSheet visible={asking} onClose={stay} height={168} label="Keep your new look?">
        <View style={{ flex: 1 }}>
          <Box x={16} y={22} w={267}>
            <Txt
              size={15}
              weight={700}
              color={ss.ink}
              style={{ textAlign: 'center' }}
              accessibilityRole="header"
            >
              Keep your new look?
            </Txt>
          </Box>
          <Box x={16} y={54} w={267}>
            <DockButton label="Keep it" ready onPress={save} />
          </Box>
          <Box x={16} y={112} w={267} style={{ alignItems: 'center' }}>
            <TextLink
              label="Put it back"
              size={12}
              color={ss.leave}
              underline={false}
              onPress={putBack}
            />
          </Box>
        </View>
      </BottomSheet>
    </>
  )
}
