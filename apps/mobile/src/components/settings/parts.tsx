import { useState, type ReactNode } from 'react'
import { Pressable, Switch, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { cc } from '../../theme/circle'
import { CardShell, PlateButton, QUIET } from '../circle/parts'
import { Txt } from '../quests/parts'
import { WheelPicker } from '../WheelPicker'

/** The least a row is tall, in points: a finger. */
const ROW = 44

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const u = useDesignScale()
  return (
    <View style={{ gap: 6 * u }}>
      {title && (
        <Txt
          size={12}
          weight={700}
          color={cc.name}
          accessibilityRole="header"
          style={{ marginLeft: 16 * u }}
        >
          {title}
        </Txt>
      )}
      <CardShell>
        <View style={{ padding: 12 * u, gap: 8 * u }}>{children}</View>
      </CardShell>
    </View>
  )
}

export const Note = ({ children }: { children: ReactNode }) => (
  <Txt size={10} weight={500} color={cc.name} lineHeight={13.5}>
    {children}
  </Txt>
)

/** What could not be loaded, and asking again. */
export function Failed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <>
      <Note>{text}</Note>
      <PlateButton {...QUIET} label="Try again" onPress={onRetry} />
    </>
  )
}

/** A name on the left, its value on the right; with `onPress` the whole row is a button. */
export function Row({
  label,
  sub,
  value,
  onPress,
  role = 'button',
  expanded,
  disabled,
  danger,
}: {
  label: string
  sub?: string
  value?: string
  onPress?: () => void
  role?: 'button' | 'link'
  expanded?: boolean
  disabled?: boolean
  danger?: boolean
}) {
  const u = useDesignScale()
  const words = (
    <>
      <View style={{ flexShrink: 0, maxWidth: value ? '55%' : '100%' }}>
        <Txt size={12} weight={600} color={danger ? cc.tag : cc.title}>
          {label}
        </Txt>
        {sub && <Note>{sub}</Note>}
      </View>
      {value !== undefined && (
        <Txt
          size={12}
          weight={500}
          color={onPress ? cc.prayDoneText : cc.name}
          numberOfLines={1}
          style={{ flex: 1, textAlign: 'right' }}
        >
          {value}
        </Txt>
      )}
    </>
  )
  const row = { minHeight: ROW, flexDirection: 'row', alignItems: 'center', gap: 10 * u } as const
  if (!onPress)
    return (
      <View accessible style={row}>
        {words}
      </View>
    )
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={role}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityHint={sub}
      accessibilityState={{ disabled: !!disabled, expanded }}
      style={({ pressed }) => [row, { opacity: pressed || disabled ? 0.5 : 1 }]}
    >
      {words}
    </Pressable>
  )
}

export function ToggleRow({
  label,
  sub,
  value,
  disabled,
  onChange,
}: {
  label: string
  sub?: string
  value: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
}) {
  const u = useDesignScale()
  return (
    <View style={{ minHeight: ROW, flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
      <View style={{ flex: 1 }}>
        <Txt size={12} weight={600} color={cc.title}>
          {label}
        </Txt>
        {sub && <Note>{sub}</Note>}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={sub}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: cc.pray, false: cc.ringAsleep }}
      />
    </View>
  )
}

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const hour12 = (h: number) => String(((h + 11) % 12) + 1)
const meridiem = (h: number) => (h < 12 ? 'AM' : 'PM')

/** A row showing the time; tapping it opens a wheel to change it. */
export function TimeRow({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (h: number) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <View>
      <Row
        label={label}
        value={`${hour12(value)}:00 ${meridiem(value)}`}
        expanded={open}
        onPress={() => setOpen((o) => !o)}
      />
      {open && (
        <WheelPicker
          values={HOURS}
          value={value}
          onChange={onChange}
          format={hour12}
          suffix={meridiem}
          label={label}
        />
      )}
    </View>
  )
}

/** One of a few, as chips. `name`: what a screen reader says for the short label. */
export function Chips<T extends string>({
  options,
  value,
  onPick,
}: {
  options: readonly { id: T; name: string }[]
  value: T
  onPick: (id: T) => void
}) {
  const u = useDesignScale()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 * u }}>
      {options.map(({ id, name }) => {
        const on = id === value
        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityLabel={name}
            accessibilityState={{ selected: on }}
            onPress={() => onPick(id)}
            style={{
              minHeight: ROW,
              minWidth: 52 * u,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 12 * u,
              borderRadius: 99,
              backgroundColor: on ? cc.pray : cc.prayDone,
            }}
          >
            <Txt size={11} weight={700} color={on ? cc.white : cc.prayDoneText}>
              {id.toUpperCase()}
            </Txt>
          </Pressable>
        )
      })}
    </View>
  )
}
