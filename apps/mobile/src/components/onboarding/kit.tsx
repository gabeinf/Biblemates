/** Small pieces the circle, sign-up and trial steps share (the lab's .inp, .tag, .seg, .chipc, .sso, .row). */
import { useState, type ReactNode } from 'react'
import { Pressable, TextInput, View, type TextInputProps } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { MONO, oc } from '../../theme/onboarding'
import { ss } from '../../theme/session'
import { sc } from '../../theme/study'
import { rubik, Txt } from '../quests/parts'
import { Plate, WEB_NO_SELECT } from '../session/parts'

export function Label({ children }: { children: string }) {
  const u = useDesignScale()
  return (
    <Txt size={10} weight="800upright" color={oc.label} style={{ letterSpacing: 0.8 * u }}>
      {children}
    </Txt>
  )
}

/** A text field (the lab's .inp). `mono` is the invite code's. */
export function Field({
  mono,
  style,
  onFocus,
  onBlur,
  ...input
}: TextInputProps & { mono?: boolean }) {
  const u = useDesignScale()
  const [focused, setFocused] = useState(false)
  return (
    <TextInput
      placeholderTextColor={ss.muted}
      selectionColor={sc.green}
      onFocus={(e) => {
        setFocused(true)
        onFocus?.(e)
      }}
      onBlur={(e) => {
        setFocused(false)
        onBlur?.(e)
      }}
      style={[
        {
          height: (mono ? 58 : 46) * u,
          borderRadius: 14 * u,
          borderWidth: 2.5,
          borderColor: focused ? sc.green : oc.field,
          backgroundColor: ss.white,
          paddingHorizontal: 14 * u,
          fontFamily: mono ? MONO : rubik[600],
          fontSize: (mono ? 22 : 14) * u,
          color: oc.ink,
        },
        mono && { textAlign: 'center', letterSpacing: 4 * u, fontWeight: '800' },
        style,
      ]}
      {...input}
    />
  )
}

/** A suggestion chip. */
export function Tag({ label, onPress }: { label: string; onPress: () => void }) {
  const u = useDesignScale()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        borderRadius: 99,
        backgroundColor: ss.white,
        borderBottomWidth: 2,
        borderBottomColor: oc.fieldEdge,
        paddingVertical: 6 * u,
        paddingHorizontal: 11 * u,
        opacity: pressed ? 0.7 : 1,
        ...WEB_NO_SELECT,
      })}
    >
      <Txt size={10.5} weight={700} color={oc.ink}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Equal-width choices in a row (3 / 5 / 7 days; Create account | Log in). */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  const u = useDesignScale()
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', gap: 8 * u }}
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.label}
            style={{
              flex: 1,
              height: 40 * u,
              borderRadius: 12 * u,
              borderWidth: 2.5,
              borderColor: on ? sc.green : oc.field,
              backgroundColor: on ? oc.tintGreen : ss.white,
              alignItems: 'center',
              justifyContent: 'center',
              ...WEB_NO_SELECT,
            }}
          >
            <Txt size={13} weight="800upright" color={on ? oc.holdDoneInk : oc.sub}>
              {o.label}
            </Txt>
          </Pressable>
        )
      })}
    </View>
  )
}

/** A round initial, its color picked from the name so a person keeps theirs. */
export function Initial({
  name,
  size = 32,
  color,
}: {
  name: string
  size?: number
  color?: string
}) {
  const u = useDesignScale()
  const bg =
    color ?? oc.avatars[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % oc.avatars.length]
  return (
    <View
      style={{
        width: size * u,
        height: size * u,
        borderRadius: size * u,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt size={size * 0.38} weight="800upright" color={ss.white}>
        {name.trim()[0]?.toUpperCase() ?? '?'}
      </Txt>
    </View>
  )
}

/** The green pill with the circle's initial (the lab's .chipc). */
export function CircleChip({
  initial,
  children,
  testID,
}: {
  initial: string
  children: ReactNode
  testID?: string
}) {
  const u = useDesignScale()
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9 * u,
        minHeight: 44 * u,
        borderRadius: 14 * u,
        backgroundColor: oc.chipGreen,
        paddingHorizontal: 12 * u,
        paddingVertical: 6 * u,
      }}
    >
      <Initial name={initial} size={26} color={sc.green} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  )
}

/** A full-width sign-in button (Apple black, Google white, email green). */
export function SsoButton({
  label,
  kind,
  icon,
  onPress,
  disabled,
  testID,
}: {
  label: string
  kind: 'apple' | 'google' | 'email'
  icon?: ReactNode
  onPress: () => void
  disabled?: boolean
  testID?: string
}) {
  const u = useDesignScale()
  const face = kind === 'apple' ? oc.appleBg : kind === 'google' ? ss.white : sc.green
  const edge = kind === 'apple' ? oc.appleEdge : kind === 'google' ? oc.fieldEdge : sc.greenEdge
  const ink = kind === 'google' ? oc.ink : ss.white
  return (
    <Plate
      radius={15}
      lift={kind === 'email' ? 4 : 3}
      edge={edge}
      bg={face}
      style={{ opacity: disabled ? 0.6 : 1 }}
    >
      <Pressable
        testID={testID}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          height: 48 * u,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 9 * u,
          borderWidth: kind === 'google' ? 2.5 : 0,
          borderColor: oc.field,
          borderRadius: 15 * u,
          ...WEB_NO_SELECT,
        }}
      >
        {icon}
        <Txt size={14} weight={700} color={ink}>
          {label}
        </Txt>
      </Pressable>
    </Plate>
  )
}
