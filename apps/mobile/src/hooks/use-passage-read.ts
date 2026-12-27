import { useEffect, useRef } from 'react'
import {
  AppState,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { useIsFocused } from 'expo-router'
import { addProgress, getProgress, isRead, saveProgress } from '../lib/passage-progress'
import { inUse, readerMoved } from '../lib/reading-minutes'

const SAVE_EVERY = 10
/** The last line may be a few points short of the edge. */
const SLACK = 8

/**
 * Counts the time in one passage while the reader is in front and in use, notes when its end is on screen, and calls `onRead`
 * once it counts as read (lib/passage-progress.ts), and again every second after: it must be safe to repeat.
 * Give `scroll` to the ScrollView (one per passage: it starts at the top) and `text` to the passage inside it.
 */
export function usePassageRead(passage: string, words: number, onRead: () => void) {
  const focused = useIsFocused()
  const seen = useRef({ passage, top: 0, height: 0, end: 0 })
  const read = useRef(onRead)
  useEffect(() => {
    read.current = onRead
  })

  const look = () => {
    const { top, height, end } = seen.current
    if (seen.current.passage === passage && height && end && top + height >= end - SLACK)
      addProgress(passage, { end: true })
  }
  const lookNow = useRef(look)
  useEffect(() => {
    lookNow.current = look
  })

  useEffect(() => {
    if (!focused || !words) return
    let n = 0
    const t = setInterval(() => {
      if (AppState.currentState !== 'background' && inUse()) addProgress(passage, { secs: 1 })
      lookNow.current()
      if (++n % SAVE_EVERY === 0) saveProgress()
      if (isRead(getProgress(passage), words)) read.current()
    }, 1000)
    return () => {
      clearInterval(t)
      saveProgress()
    }
  }, [passage, words, focused])

  /** What was measured for another passage says nothing about this one. */
  const at = () =>
    seen.current.passage === passage
      ? seen.current
      : (seen.current = { passage, top: 0, height: 0, end: 0 })
  return {
    scroll: {
      onLayout: (e: LayoutChangeEvent) => {
        at().height = e.nativeEvent.layout.height
      },
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        at().top = e.nativeEvent.contentOffset.y
        readerMoved() // a screen reader scrolls without a touch
        look()
      },
      scrollEventThrottle: 100,
    },
    text: {
      onLayout: (e: LayoutChangeEvent) => {
        const { y, height } = e.nativeEvent.layout
        at().end = y + height
      },
    },
  }
}
