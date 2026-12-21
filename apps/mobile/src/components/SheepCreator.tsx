import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { SvgXml } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ACCESSORY_SVG } from '../lib/sheep-accessory-art'
import {
  BLUSHES,
  GLASSES,
  HATS,
  NAME_MAX,
  NECKS,
  ONBOARDING_SKINS,
  RINGS,
  SKINS,
  WOOLS,
  randomLook,
  setLashes,
  type SheepLook,
} from '../lib/sheepLook'
import { sheepColors } from '../theme/sheep'
import { colors, radii, spacing } from '../theme/tokens'
import { ringColor } from './SheepAvatar'
import { KeyboardScreen } from './KeyboardScreen'
import { AppText, ChunkyButton } from './ui'
import { LambView } from './ui/LambView'

type Cat = 'wool' | 'skin' | 'blush' | 'hat' | 'glasses' | 'neck' | 'ring'
const CATS: { id: Cat; label: string }[] = [
  { id: 'wool', label: 'Wool' },
  { id: 'skin', label: 'Face' },
  { id: 'blush', label: 'Cheeks' },
  { id: 'hat', label: 'Hats' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'neck', label: 'Neck' },
  { id: 'ring', label: 'Backdrop' },
]
const ONBOARDING_CATS: Cat[] = ['wool', 'skin', 'blush']
const VIEWBOX = { hat: '30 6 140 110', glasses: '46 76 108 60', neck: '36 100 128 96' } as const
// The creator is its own little world: sky, sun and meadow, not part of the app palette.
const sky = sheepColors

/** Gender button symbol: ♂ blue / ♀ pink. */
function Gender({ girl }: { girl: boolean }) {
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24">
      {girl ? (
        <>
          <Circle cx={12} cy={9} r={5.5} fill="none" stroke={sheepColors.girl} strokeWidth={2.6} />
          <Path
            d="M12 14.5V22M8.5 19h7"
            stroke={sheepColors.girl}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <Circle cx={10} cy={14} r={5.5} fill="none" stroke={sheepColors.boy} strokeWidth={2.6} />
          <Path
            d="M14 10l6-6M14.5 4H20v5.5"
            stroke={sheepColors.boy}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      )}
    </Svg>
  )
}

function Tile({
  label,
  selected,
  onPress,
  children,
}: {
  label: string
  selected: boolean
  onPress: () => void
  children?: React.ReactNode
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[styles.tile, selected && styles.tileOn]}
    >
      <View style={styles.tileArt}>{children}</View>
      <AppText variant="caption" style={styles.tileLabel}>
        {label}
      </AppText>
      {selected ? (
        <View style={styles.check}>
          <AppText variant="caption" style={styles.checkMark}>
            ✓
          </AppText>
        </View>
      ) : null}
    </Pressable>
  )
}

const Dot = ({ hex }: { hex: string }) => <View style={[styles.dot, { backgroundColor: hex }]} />

/**
 * The sheep creator (app: every category; onboarding: wool, face and cheeks, a required name and no close button).
 * One Rive sheep in the ring; every pick only writes the view model, so it keeps idling and blinking. Tiles are static art.
 */
export function SheepCreator({
  initial,
  onboarding,
  onDone,
  onClose,
}: {
  initial: SheepLook
  onboarding?: boolean
  onDone: (look: SheepLook) => void
  onClose?: () => void
}) {
  const insets = useSafeAreaInsets()
  const [look, setLook] = useState(initial)
  const cats = onboarding ? ONBOARDING_CATS : CATS.map((c) => c.id)
  const [cat, setCat] = useState<Cat>(cats[0])
  const set = (patch: Partial<SheepLook>) => setLook((l) => ({ ...l, ...patch }))
  const skins = onboarding
    ? SKINS.filter((s) => (ONBOARDING_SKINS as readonly string[]).includes(s.id))
    : SKINS
  const nameOk = look.name.trim().length > 0
  const faceHex = SKINS.find((s) => s.id === look.skin)!.hex

  const options = useMemo(() => {
    const art = (kind: 'hat' | 'glasses' | 'neck', id: string) =>
      id === 'none' ? null : (
        <SvgXml
          xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX[kind]}">${ACCESSORY_SVG[kind][id]}</svg>`}
          width={64}
          height={52}
        />
      )
    const list = (kind: 'hat' | 'glasses' | 'neck', ids: readonly string[]) =>
      ids.map((id) => ({
        id,
        label: id === 'sun' ? 'Shades' : id[0].toUpperCase() + id.slice(1),
        art: art(kind, id),
      }))
    switch (cat) {
      case 'wool':
        return WOOLS.map((w) => ({ id: w.id, label: w.label, art: <Dot hex={w.hex} /> }))
      case 'skin':
        return skins.map((s) => ({ id: s.id, label: s.label, art: <Dot hex={s.hex} /> }))
      case 'blush':
        return BLUSHES.map((b) => ({
          id: b,
          label: b[0].toUpperCase() + b.slice(1),
          art: <Dot hex={b === 'none' ? faceHex : sheepColors.blush[b]} />,
        }))
      case 'ring':
        return RINGS.map((r) => ({ id: r.id, label: r.label, art: <Dot hex={r.hex} /> }))
      case 'hat':
        return list('hat', HATS)
      case 'glasses':
        return list('glasses', GLASSES)
      default:
        return list('neck', NECKS)
    }
  }, [cat, skins, faceHex])

  const pick = (id: string) => set({ [cat]: id } as Partial<SheepLook>)

  return (
    <View style={styles.root}>
      <KeyboardScreen
        footer={
          <View style={{ paddingBottom: insets.bottom }}>
            <ChunkyButton
              label={onboarding ? 'That’s me!' : 'Done'}
              disabled={onboarding && !nameOk}
              onPress={() => onDone({ ...look, name: look.name.trim() || 'Woolly' })}
            />
          </View>
        }
      >
        <View style={[styles.scene, { paddingTop: insets.top + spacing.sm }]}>
          {onClose && !onboarding ? (
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={[styles.close, { top: insets.top + spacing.sm }]}
            >
              <AppText variant="body" style={styles.closeX}>
                ✕
              </AppText>
            </Pressable>
          ) : null}
          <AppText variant="title" style={styles.title}>
            {onboarding ? 'MAKE YOUR SHEEP' : 'YOUR SHEEP'}
          </AppText>
          <View style={styles.stage}>
            <Pressable
              onPress={() => setLook((l) => randomLook(l))}
              accessibilityRole="button"
              accessibilityLabel="Surprise me"
              style={styles.side}
            >
              <View style={styles.sideBtn}>
                <AppText variant="title">🎲</AppText>
              </View>
              <AppText variant="caption" style={styles.sideLabel}>
                Surprise me
              </AppText>
            </Pressable>
            <View style={[styles.ring, { backgroundColor: ringColor(look.ring) }]}>
              <LambView view="front" size={230} look={look} />
            </View>
            <Pressable
              onPress={() => setLook((l) => setLashes(l, !l.lashes))}
              accessibilityRole="button"
              accessibilityLabel="Gender"
              accessibilityState={{ selected: look.lashes }}
              style={styles.side}
            >
              <View style={styles.sideBtn}>
                <Gender girl={look.lashes} />
              </View>
              <AppText variant="caption" style={styles.sideLabel}>
                Gender
              </AppText>
            </Pressable>
          </View>
          <TextInput
            value={look.name}
            onChangeText={(name) => set({ name: name.slice(0, NAME_MAX) })}
            placeholder="Name your sheep"
            placeholderTextColor={colors.muted}
            maxLength={NAME_MAX}
            returnKeyType="done"
            accessibilityLabel="Sheep name"
            style={styles.name}
          />
        </View>
        <View style={styles.panel}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            keyboardShouldPersistTaps="handled"
          >
            {CATS.filter((c) => cats.includes(c.id)).map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setCat(c.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: cat === c.id }}
                style={[styles.chip, cat === c.id && styles.chipOn]}
              >
                <AppText
                  variant="body"
                  style={[styles.chipText, cat === c.id && styles.chipTextOn]}
                >
                  {c.label}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.grid}>
            {options.map((o) => (
              <Tile
                key={o.id}
                label={o.label}
                selected={(look as Record<string, unknown>)[cat] === o.id}
                onPress={() => pick(o.id)}
              >
                {o.art}
              </Tile>
            ))}
          </View>
        </View>
      </KeyboardScreen>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sky.sky },
  scene: {
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.md,
  },
  close: {
    position: 'absolute',
    left: spacing.md,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: sheepColors.glass,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  closeX: { color: sky.title },
  title: {
    color: colors.surface,
    letterSpacing: 1,
    textShadowColor: sky.title,
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 0 },
  },
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    paddingHorizontal: spacing.md,
  },
  ring: {
    width: 250,
    height: 250,
    borderRadius: 125,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    borderWidth: 8,
    borderColor: sheepColors.glassRing,
  },
  side: { alignItems: 'center', gap: 4, width: 68 },
  sideBtn: {
    width: 58,
    height: 58,
    borderRadius: radii.md,
    backgroundColor: sky.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideLabel: { color: sky.title, fontWeight: '700' },
  name: {
    alignSelf: 'stretch',
    marginHorizontal: spacing.xl,
    height: 48,
    borderRadius: 24,
    backgroundColor: sky.tile,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: colors.Ink,
  },
  panel: {
    backgroundColor: sky.panel,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginHorizontal: -spacing.lg,
    padding: spacing.md,
    gap: spacing.md,
    minHeight: 360,
  },
  chips: { gap: spacing.xs },
  chip: {
    paddingHorizontal: spacing.md,
    height: 40,
    borderRadius: 20,
    backgroundColor: sky.chip,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.Gold },
  chipText: { color: sky.chipInk, fontWeight: '700' },
  chipTextOn: { color: colors.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tile: {
    width: '23.5%',
    aspectRatio: 1,
    borderRadius: radii.md,
    backgroundColor: sky.tile,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  tileOn: { borderColor: colors.Gold },
  tileArt: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { color: sky.chipInk, fontWeight: '700' },
  dot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 4,
    borderColor: sheepColors.dotLine,
  },
  check: {
    position: 'absolute',
    right: -6,
    top: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.Gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { color: colors.surface },
})
