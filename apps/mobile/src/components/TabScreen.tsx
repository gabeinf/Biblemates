import { useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useDesignScale } from '../hooks/use-design-scale'
import { TAB, tabScale } from '../theme/tab-bar'

/** How far the panel's rounded top sits over the header art (reference px). */
const OVERLAP = 30
const RADIUS = 16
const BOTTOM_GAP = 24
/** The least a tab leaves to scroll, in pt. */
const MIN_SCROLL = 150

/**
 * Reference px to take out of the gaps of a still part `still` pt tall (status bar included), so a short phone keeps
 * MIN_SCROLL of its body. 0 on every phone with room; never more than `max`, past which the header would collide.
 */
export function useTighten(still: number, max: number) {
  const u = useDesignScale()
  const room = useWindowDimensions().height - useTabBarRoom() - MIN_SCROLL
  return Math.min(max, Math.max(0, (still - room) / u))
}

/** The height the tab bar takes below these screens, in pt. */
const useTabBarRoom = () =>
  TAB.content * tabScale(useWindowDimensions().width) + useSafeAreaInsets().bottom

/**
 * The four main tabs: a still part and a body that scrolls below it, at its natural height. Everything in `header` and
 * `front` keeps its reference position (`Box`), measured from below the status bar; `pinned` is in normal flow.
 */
export function TabScreen({
  header,
  headerHeight,
  statusColor,
  panelColor,
  scene,
  pinned,
  front,
  page = 0,
  start,
  hasInput = false,
  children,
}: {
  header: ReactNode
  /** Reference px. The panel starts OVERLAP above the end of the art; with a `scene` the body starts right at it. */
  headerHeight: number
  /** Fills the status bar above the art. */
  statusColor?: string
  panelColor: string
  /** Full-screen art behind everything (Today): the body is then transparent and the header runs under the status bar. */
  scene?: ReactNode
  /** Stays at the top of the panel, as tall as its content. Rows are cut off at its bottom edge. */
  pinned?: ReactNode
  /** Header parts drawn over the panel's edge. */
  front?: ReactNode
  /** Which segment `children` is: each one comes back where it was left. */
  page?: number
  /** How far down this page opens, in pt: the first time, and again when it moves. */
  start?: number
  /** The body holds a text field: its last rows can be scrolled above the keyboard. Fixed for a screen's life. */
  hasInput?: boolean
  children: ReactNode
}) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const top = scene ? 0 : insets.top
  const tabBar = useTabBarRoom()
  const Scroll = (hasInput ? KeyboardAwareScrollView : ScrollView) as typeof ScrollView

  const scroll = useRef<ScrollViewInstance>(null)
  const offsets = useRef<Record<number, number>>({})
  const shown = useRef(page)
  useLayoutEffect(() => {
    if (shown.current === page) return
    shown.current = page
    scroll.current?.scrollTo({ y: offsets.current[page] ?? 0, animated: false })
  }, [page])
  const started = useRef<Record<number, number>>({})
  useLayoutEffect(() => {
    if (start === undefined || started.current[page] === start) return
    started.current[page] = offsets.current[page] = start
    scroll.current?.scrollTo({ y: start, animated: false })
  }, [page, start])

  return (
    <View style={{ flex: 1, backgroundColor: panelColor }}>
      {scene && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {scene}
        </View>
      )}
      <View
        testID="tab-header"
        style={{
          height: top + headerHeight * u,
          paddingTop: top,
          overflow: 'hidden',
          backgroundColor: statusColor,
        }}
      >
        <View style={{ flex: 1 }}>{header}</View>
      </View>
      <View
        testID="panel"
        style={[
          { flex: 1 },
          !scene && {
            marginTop: -OVERLAP * u,
            borderTopLeftRadius: RADIUS * u,
            borderTopRightRadius: RADIUS * u,
            backgroundColor: panelColor,
            overflow: 'hidden',
          },
        ]}
      >
        {pinned && <View testID="tab-pinned">{pinned}</View>}
        <Scroll
          ref={scroll}
          // the keyboard covers the tab bar first, so only the rest of it takes room from the list
          {...(hasInput && { bottomOffset: 16, extraKeyboardSpace: -tabBar })}
          testID="tab-scroll"
          style={{ flex: 1 }}
          // the tab bar takes its own room below this view, so only the gap is left to add
          contentContainerStyle={{ flexGrow: 1, paddingBottom: BOTTOM_GAP }}
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={(e) => {
            offsets.current[shown.current] = e.nativeEvent.contentOffset.y
          }}
        >
          {children}
        </Scroll>
      </View>
      {front && (
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', left: 0, right: 0, top, height: headerHeight * u }}
        >
          {front}
        </View>
      )}
    </View>
  )
}
