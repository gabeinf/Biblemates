import { createContext, useContext, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import Svg, { Path } from 'react-native-svg'
import { useDesignScale } from '../../hooks/use-design-scale'
import { oc } from '../../theme/onboarding'
import { Txt } from '../quests/parts'
import { TextLink } from '../session/parts'
import { FrontHill } from './Meadow'

/** The height of the body's viewport (0 until measured): a child that must fill it, like the creator's tile panel, reads it. */
const BodyHeight = createContext(0)
export const useBodyHeight = () => useContext(BodyHeight)

/** Side padding of every onboarding screen, in reference px. */
export const PAD = 18
/** The gap above the footer, in points, and the least padding under it. */
const FOOTER_TOP = 12
const FOOTER_MIN_BOTTOM = 16

/**
 * How much of the lab's 299x647 frame fits the screen vertically (0.7 to 1). The lab's art is drawn for a tall phone;
 * hero art (sheep, pots) multiplies its size by this, so a short phone shrinks it instead of scrolling the screen.
 */
export function useVScale(): number {
  const u = useDesignScale()
  const { height } = useWindowDimensions()
  return Math.max(0.7, Math.min(1, height / (647 * u)))
}

/**
 * An onboarding screen: full-bleed, safe-area, no global header. A body that flexes (and scrolls when it must) over a
 * footer pinned above the bottom inset: `paddingBottom = max(inset, 16)`, 12 pt above it. The primary button lives in
 * `footer`, never in the body, so it is never clipped. `keyboard` makes the footer ride the keyboard (CLAUDE.md →
 * "Keyboard-aware layouts"). `header` is the step's own chrome (the lesson's × and bar, or a back chevron).
 */
export function Screen({
  children,
  footer,
  header,
  bg,
  hill,
  keyboard,
  scroll = true,
  gap = 0,
  color = oc.paper,
  padded = true,
  inSheet,
  haveAccount,
}: {
  children: ReactNode
  footer?: ReactNode
  header?: ReactNode
  /** Full-bleed art behind everything (a `Meadow`). */
  bg?: ReactNode
  /** Draws the front hill over the body, behind the footer (the peek: the sheep stands behind it). */
  hill?: boolean
  keyboard?: boolean
  /** false for a short screen whose art must not be clipped (the peek). */
  scroll?: boolean
  /** Space between the body's children, in reference px. */
  gap?: number
  /** Page color (the creator's sky). */
  color?: string
  /** false when the body runs edge to edge and pads itself. */
  padded?: boolean
  /** On a sheet that ends at the foot of the screen: room for its handle instead of the status bar. */
  inSheet?: boolean
  /** Offers the way in for players who have an account (onboarding steps 2 to 11; 1 and 12 have their own). */
  haveAccount?: boolean
}) {
  const u = useDesignScale()
  const insets = useSafeAreaInsets()
  const [footerH, setFooterH] = useState(0)
  const [bodyH, setBodyH] = useState(0)
  const bottom = Math.max(insets.bottom, FOOTER_MIN_BOTTOM)
  const bodyStyle = {
    flexGrow: 1,
    paddingHorizontal: padded ? PAD * u : 0,
    paddingTop: 8,
    paddingBottom: footer || haveAccount ? 12 : bottom,
    gap: gap * u,
  }

  const footerEl = footer || haveAccount ? (
    <View
      testID="onboarding-footer"
      onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}
      style={{
        paddingHorizontal: PAD * u,
        paddingTop: FOOTER_TOP,
        paddingBottom: bottom,
        gap: 8 * u,
        // over a keyboard the fields scroll behind it
        backgroundColor: keyboard ? color : undefined,
      }}
    >
      {footer}
      {haveAccount ? <HaveAccount /> : null}
    </View>
  ) : null

  const body = keyboard ? (
    <KeyboardAwareScrollView
      testID="onboarding-body"
      style={styles.flex}
      contentContainerStyle={bodyStyle}
      bottomOffset={footerH + 16}
      onLayout={(e) => setBodyH(e.nativeEvent.layout.height)}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </KeyboardAwareScrollView>
  ) : scroll ? (
    <ScrollView
      testID="onboarding-body"
      style={styles.flex}
      contentContainerStyle={bodyStyle}
      bounces={false}
      onLayout={(e) => setBodyH(e.nativeEvent.layout.height)}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      testID="onboarding-body"
      style={[styles.flex, bodyStyle, hill && { paddingBottom: footerH + 30 * u }]}
    >
      {children}
    </View>
  )

  return (
    <View
      testID="onboarding-screen"
      style={[styles.root, { paddingTop: inSheet ? 10 * u : insets.top, backgroundColor: color }]}
    >
      {bg}
      {header}
      <BodyHeight.Provider value={bodyH}>{body}</BodyHeight.Provider>
      {hill ? <FrontHill height={footerH + 70 * u} /> : null}
      {keyboard && footerEl ? (
        // Drop the inset (less 12 pt of air) while the keyboard is open, so the button sits just above it.
        <KeyboardStickyView offset={{ closed: 0, opened: Math.max(insets.bottom - 12, 0) }}>
          {footerEl}
        </KeyboardStickyView>
      ) : (
        footerEl
      )}
    </View>
  )
}

/** Its own component: only an onboarding screen needs the router. */
function HaveAccount() {
  const router = useRouter()
  return (
    <View style={{ alignItems: 'center' }}>
      <TextLink
        testID="have-account"
        label="I already have an account"
        size={11}
        color={oc.sub}
        onPress={() => router.navigate('/sign-in')} // a double tap never stacks two
      />
    </View>
  )
}

/** The small round back chevron of steps 8 to 12. */
export function BackChevron({ onPress }: { onPress: () => void }) {
  const u = useDesignScale()
  return (
    <View style={{ paddingHorizontal: 12 * u, paddingTop: 8 }}>
      <Pressable
        testID="back"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8 * u}
        style={{
          width: 30 * u,
          height: 30 * u,
          borderRadius: 30 * u,
          backgroundColor: oc.backBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Svg width={14 * u} height={14 * u} viewBox="0 0 24 24" fill="none">
          <Path
            d="M15 5l-7 7 7 7"
            stroke={oc.backInk}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Pressable>
    </View>
  )
}

/** A centered headline and its one line of copy (the circle steps). */
export function Headline({
  title,
  sub,
  size = 21,
}: {
  title: string
  sub?: string
  size?: number
}) {
  const u = useDesignScale()
  return (
    <View style={{ alignItems: 'center', gap: 6 * u, paddingHorizontal: 8 * u }}>
      <Txt
        size={size}
        weight="800upright"
        color={oc.ink}
        lineHeight={size + 4}
        style={{ textAlign: 'center' }}
        accessibilityRole="header"
      >
        {title}
      </Txt>
      {sub ? (
        <Txt
          size={11.5}
          weight={500}
          color={oc.sub}
          lineHeight={15}
          style={{ textAlign: 'center' }}
        >
          {sub}
        </Txt>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: oc.paper },
  flex: { flex: 1 },
})
