/** The pieces every shop is made of, and what a shop can do to its header. */
import { createContext, useContext, type ReactNode } from 'react'
import { Pressable, View, type GestureResponderEvent, type ViewStyle } from 'react-native'
import type { Farm, Result } from '@biblemates/pasture'
import { shopColors as c, shopIcons } from '../../../theme/pasture/shops'
import { haptic } from '../../ui/haptics'
import { Label } from '../hud/shared'
import { ArtImage } from '../parts/ArtImage'
import { Coin } from '../parts/Coin'
import { useStage } from '../stage'
import { farm, run } from '../store'

/** A point of the screen, from a press. */
export type Point = { x: number; y: number }
export const at = (e?: GestureResponderEvent): Point | undefined =>
  e?.nativeEvent?.pageY ? { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY } : undefined

export type ShopHost = {
  /** The keeper says it; `happy` also beams. */
  talk: (text: string, happy?: boolean) => void
  /** Drawings from one place to another, one after another. A missing place is the keeper. */
  fly: (
    svg: string,
    size: number,
    from: Point | 'chip' | undefined,
    to: Point | 'chip' | undefined,
    n?: number,
    delay?: number,
  ) => void
  top: () => void
}
export const Host = createContext<ShopHost>({
  talk: () => undefined,
  fly: () => undefined,
  top: () => undefined,
})
export const useShop = () => useContext(Host)

/** A shop action: the keeper says its line, so the world's message stays out of it. */
export function deal(act: (f: Farm) => Result): Result {
  let res: Result = { ok: false, fx: [] }
  run((f) => {
    res = act(f)
    return { ok: res.ok, fx: res.fx }
  })
  if (!res.ok) haptic.warning()
  return res
}
export const coins = () => farm().st.coins

/** The green price button (`.pr`). `off` looks closed but still answers. `label` is what a screen reader says. */
export function Price({
  label,
  text,
  before,
  coin,
  icon,
  off,
  second,
  disabled,
  big,
  onPress,
  style,
}: {
  label: string
  text: string
  before?: string
  coin?: boolean
  icon?: ReactNode
  off?: boolean
  second?: boolean
  disabled?: boolean
  big?: boolean
  onPress: (e?: GestureResponderEvent) => void
  style?: ViewStyle
}) {
  const { u } = useStage()
  const grey = off || disabled
  const [face, edge, ink] = grey
    ? [c.off, c.offEdge, c.offText]
    : second
      ? [c.second, c.secondEdge, c.secondText]
      : [c.buy, c.buyEdge, c.white]
  const size = big ? 14 : 12
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={{ top: 6 * u, bottom: 8 * u }}
      style={({ pressed }) => [
        {
          height: (big ? 46 : 25) * u,
          borderRadius: (big ? 14 : 9) * u,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5 * u,
          backgroundColor: face,
          boxShadow: `0 ${(pressed ? 1 : big ? 4 : 3) * u}px 0 ${edge}`,
          transform: [{ translateY: pressed ? 2 * u : 0 }],
        },
        style,
      ]}
    >
      {before ? (
        <Label size={size} color={ink}>
          {before}
        </Label>
      ) : null}
      {coin ? <Coin size={big ? 18 : 15} /> : null}
      {icon}
      <Label size={size} color={ink}>
        {text}
      </Label>
    </Pressable>
  )
}

export function Heading({ children, right }: { children: string; right?: string }) {
  const { u } = useStage()
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 6 * u,
        marginBottom: 7 * u,
        marginHorizontal: 2 * u,
      }}
    >
      <View accessible accessibilityRole="header" accessibilityLabel={children}>
        <Label size={11} weight={800} color={c.head} style={{ letterSpacing: 0.77 * u }}>
          {children}
        </Label>
      </View>
      {right ? (
        <Label size={11} weight={800} color={c.head}>
          {right}
        </Label>
      ) : null}
    </View>
  )
}

export function Note({ children, quote }: { children: ReactNode; quote?: boolean }) {
  const { u } = useStage()
  return (
    <View
      style={{
        borderRadius: 14 * u,
        backgroundColor: c.whiteSoft,
        padding: (quote ? 14 : 10) * u,
        marginBottom: 9 * u,
      }}
    >
      <Label
        size={10.5}
        weight={600}
        line={14}
        color={c.sub}
        style={{ textAlign: 'center', fontStyle: quote ? 'italic' : 'normal' }}
      >
        {children}
      </Label>
    </View>
  )
}

/** The row of tabs (`.stb`). The chosen one says it is on. */
export function Tabs({
  tabs,
  on,
  pick,
}: {
  tabs: { name: string; icon?: ReactNode }[]
  on: number
  pick: (i: number) => void
}) {
  const { u } = useStage()
  return (
    <View style={{ flexDirection: 'row', gap: 5 * u, marginBottom: 8 * u }}>
      {tabs.map((t, i) => (
        <Pressable
          key={t.name}
          onPress={() => pick(i)}
          accessibilityRole="button"
          accessibilityLabel={t.name}
          accessibilityState={{ selected: i === on }}
          hitSlop={{ top: 5 * u, bottom: 5 * u }}
          style={{
            flex: 1,
            height: 34 * u,
            borderRadius: 11 * u,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4 * u,
            backgroundColor: i === on ? c.white : c.whiteSoft,
            boxShadow: i === on ? `0 ${2 * u}px 0 ${c.cardEdge}` : undefined,
          }}
        >
          {t.icon}
          <Label size={10} color={i === on ? c.text : c.soft}>
            {t.name}
          </Label>
        </Pressable>
      ))}
    </View>
  )
}

export function Grid({ children }: { children: ReactNode }) {
  const { u } = useStage()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 7 * u, rowGap: 9 * u }}>
      {children}
    </View>
  )
}

/** A card of a grid: a picture on its bed of soil, words, and one price button. */
export function Card({
  bg,
  height = 154,
  faded,
  bare,
  art,
  children,
  button,
  onPress,
  label,
}: {
  bg: string
  height?: number
  faded?: boolean
  /** No bed of soil under the picture. */
  bare?: boolean
  art: ReactNode
  children: ReactNode
  button: ReactNode
  /** With `onPress` the card itself is a button too, beside the price button. */
  onPress?: () => void
  label?: string
}) {
  const { u } = useStage()
  return (
    <View
      style={{
        width: 134 * u,
        // larger text makes it taller
        minHeight: height * u,
        borderRadius: 15 * u,
        backgroundColor: c.white,
        boxShadow: `0 ${2 * u}px 0 ${c.cardEdge}`,
        overflow: 'hidden',
      }}
    >
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessible={!!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={label}
        style={{ flexGrow: 1 }}
      >
        <View
          style={{
            margin: 5 * u,
            marginBottom: 0,
            height: 78 * u,
            borderRadius: 11 * u,
            overflow: 'hidden',
            backgroundColor: bg,
            alignItems: 'center',
            justifyContent: 'flex-end',
            opacity: faded ? 0.55 : 1,
          }}
        >
          {bare ? null : (
            <View style={{ position: 'absolute', bottom: -13 * u }}>
              <ArtImage svg={shopIcons.mound} />
            </View>
          )}
          <View style={{ marginBottom: 6 * u }}>{art}</View>
        </View>
        <View style={{ paddingHorizontal: 10 * u, paddingTop: 5 * u }}>{children}</View>
      </Pressable>
      <View style={{ marginHorizontal: 8 * u, marginTop: 2 * u, marginBottom: 9 * u }}>
        {button}
      </View>
    </View>
  )
}

/** "12 held" in the corner of a card's picture. */
export function Held({ n }: { n: number }) {
  const { u } = useStage()
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        right: 9 * u,
        top: 9 * u,
        borderRadius: 99,
        backgroundColor: c.white,
        paddingVertical: 2 * u,
        paddingHorizontal: 7 * u,
      }}
    >
      <Label size={9} color={c.brown}>{`${n} held`}</Label>
    </View>
  )
}

/** A line of the bakery, the lumber yard and your hens (`.odr`). */
export function Row({
  art,
  title,
  sub,
  children,
}: {
  art: ReactNode
  title: string
  sub: string
  children: ReactNode
}) {
  const { u } = useStage()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10 * u,
        borderRadius: 16 * u,
        backgroundColor: c.white,
        boxShadow: `0 ${2 * u}px 0 ${c.cardEdge}`,
        paddingVertical: 10 * u,
        paddingHorizontal: 11 * u,
        marginBottom: 8 * u,
      }}
    >
      {art}
      <View accessible style={{ flex: 1 }}>
        <Label size={12.5} color={c.text}>
          {title}
        </Label>
        <Label size={10} weight={600} color={c.sub} style={{ marginTop: 2 * u }}>
          {sub}
        </Label>
      </View>
      <View style={{ width: 82 * u }}>{children}</View>
    </View>
  )
}
