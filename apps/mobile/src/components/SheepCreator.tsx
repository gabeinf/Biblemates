import { TEXT_CAP } from './ui/AppText'
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { SvgXml } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PA } from '@biblemates/pasture/prices'
import { getClothes, inCloset, owns, priceOf, useClothes, type ClothesKind } from '../lib/closet'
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
  randomOnboardingLook,
  ringColor,
  setLashes,
  type SheepLook,
} from '../lib/sheepLook'
import { shopIcons } from '../theme/pasture/shops'
import { sheepColors } from '../theme/sheep'
import { colors, radii, spacing } from '../theme/tokens'
import { ClothesArt, Dot } from './ClothesArt'
import { Screen, useBodyHeight } from './onboarding/Screen'
import { AppText, ChunkyButton } from './ui'
import { LambView } from './ui/LambView'
import type { SheepMood } from '../lib/rive-contract'

const CATS: { id: ClothesKind; label: string }[] = [
  { id: 'wool', label: 'Wool' },
  { id: 'skin', label: 'Face' },
  { id: 'blush', label: 'Cheeks' },
  { id: 'hat', label: 'Hats' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'neck', label: 'Neck' },
  { id: 'ring', label: 'Backdrop' },
]
const ONBOARDING_CATS: ClothesKind[] = ['wool', 'skin', 'blush']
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
  locked,
  price,
  onPress,
  children,
}: {
  label: string
  selected: boolean
  /** Not yours yet: a lock, and what the shop asks for it. A tap says who has it. */
  locked: boolean
  price?: number
  onPress: () => void
  children?: React.ReactNode
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        locked
          ? `${label}, locked${price ? `, ${price.toLocaleString('en-US')} coins` : ''}`
          : label
      }
      accessibilityState={{ selected }}
      style={[styles.tile, selected && styles.tileOn]}
    >
      <View style={[styles.tileArt, locked && styles.tileLocked]}>{children}</View>
      {locked && price ? (
        <View style={styles.price}>
          <SvgXml xml={PA.coin(40)} width={14} height={14} />
          <AppText variant="caption" numberOfLines={1} style={styles.tileLabel}>
            {price.toLocaleString('en-US')}
          </AppText>
        </View>
      ) : (
        <AppText variant="caption" numberOfLines={1} adjustsFontSizeToFit style={styles.tileLabel}>
          {label}
        </AppText>
      )}
      {locked ? (
        <View style={[styles.check, styles.lock]} testID="tile-lock">
          <SvgXml xml={shopIcons.lock} width={11} height={12} />
        </View>
      ) : null}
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

/** A surprise, less what is not yours. */
function surprise(look: SheepLook, onboarding?: boolean): SheepLook {
  const next = onboarding ? randomOnboardingLook(look) : randomLook(look)
  const kept = CATS.filter((c) => !owns(c.id, next[c.id])).map((c) => [c.id, look[c.id]])
  return { ...next, ...Object.fromEntries(kept) }
}

/** The sheep's tap line in the creator: a bubble, never a hop. */
const GIFT = 'Tabitha has a gift waiting!'
const TAPS = ['Baa!', 'That tickles!', 'Do I look good?', 'Baa-eautiful!']

/** The sheep creator of onboarding: wool, face and cheeks, a required name and no close button. */
export function SheepCreator({
  initial,
  onDone,
  haveAccount,
}: {
  initial: SheepLook
  onDone: (look: SheepLook) => void
  /** Onboarding only. */
  haveAccount?: boolean
}) {
  const [look, setLook] = useState(initial)
  const name = look.name.trim()
  return (
    <Screen
      haveAccount={haveAccount}
      color={sky.sky}
      padded={false}
      keyboard
      footer={
        <ChunkyButton
          label="That’s me!"
          disabled={!name}
          onPress={() => onDone({ ...look, name })}
        />
      }
    >
      <Dresser look={look} setLook={setLook} onboarding />
    </Screen>
  )
}

/**
 * The sheep and everything it can wear, inside a `Screen`: the onboarding creator, and the closet with every category.
 * One Rive sheep in the ring; every pick only writes the view model. The sheep plays two moods and nothing else: idle,
 * and a happy smile for a moment after a pick. It is not tappable (the .riv would hop); a tap shows a bubble instead.
 * The tile panel fills the space between the category tabs and the footer and scrolls inside it, tiles from the top.
 */
export function Dresser({
  look,
  setLook,
  onboarding,
  onClose,
  onLocked,
}: {
  look: SheepLook
  setLook: Dispatch<SetStateAction<SheepLook>>
  onboarding?: boolean
  /** Draws a close button in the corner. */
  onClose?: () => void
  /** A tap on something that is not the player's yet. */
  onLocked?: (kind: ClothesKind, id: string) => void
}) {
  useClothes() // `owns` below answers from it
  const insets = useSafeAreaInsets()
  const { height, width } = useWindowDimensions()
  const bodyH = useBodyHeight()
  const [mood, setMood] = useState<SheepMood>('idle')
  const [bubble, setBubble] = useState<string | null>(() =>
    !onboarding && getClothes()?.free ? GIFT : null,
  )
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const taps = useRef(0)
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (ms: number, fn: () => void) => void timers.current.push(setTimeout(fn, ms))
  useEffect(() => {
    if (bubble !== GIFT) return
    AccessibilityInfo.announceForAccessibility(GIFT)
    const t = setTimeout(() => setBubble(null), 5000)
    return () => clearTimeout(t)
  }, [bubble])
  const cats = onboarding ? ONBOARDING_CATS : CATS.map((c) => c.id)
  const [cat, setCat] = useState<ClothesKind>(cats[0])
  /** A pick smiles for a moment, then the sheep is idle again. */
  const smile = () => {
    setMood('happy')
    later(1400, () => setMood('idle'))
  }
  const set = (patch: Partial<SheepLook>) => {
    setLook((l) => ({ ...l, ...patch }))
    smile()
  }
  const skins = onboarding
    ? SKINS.filter((s) => (ONBOARDING_SKINS as readonly string[]).includes(s.id))
    : SKINS
  const faceHex = SKINS.find((s) => s.id === look.skin)!.hex
  // The ring shrinks on a short or narrow phone so the tiles keep room and both side buttons stay on screen. The closet
  // has less height and more to show, so there it is smaller.
  const sideRoom = 2 * (68 + spacing.md) + 2 * spacing.xs
  const ringSize = Math.round(
    Math.min(
      250,
      Math.max(150, (height - insets.top - insets.bottom) * (onboarding ? 0.3 : 0.24)),
      width - sideRoom,
    ),
  )

  const options = useMemo(() => {
    const art = (kind: 'hat' | 'glasses' | 'neck', id: string) =>
      id === 'none' ? null : <ClothesArt kind={kind} id={id} width={64} height={52} />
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
  const tap = () => {
    setBubble(TAPS[taps.current++ % TAPS.length])
    later(1800, () => setBubble(null))
  }

  return (
    // Fills the body so the panel below can flex: its height is the body's, not its content's.
    <View style={[styles.page, bodyH > 0 && { height: bodyH - 20 }]}>
      <View style={styles.scene}>
        {onClose ? (
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={6}
            style={styles.close}
          >
            <AppText variant="body" style={styles.closeX}>
              ✕
            </AppText>
          </Pressable>
        ) : null}
        <AppText
          variant="title"
          accessibilityRole="header"
          maxFontSizeMultiplier={1.2}
          style={styles.title}
        >
          {onboarding ? 'MAKE YOUR SHEEP' : 'YOUR CLOSET'}
        </AppText>
        <View style={styles.stage}>
          <Pressable
            onPress={() => {
              setLook((l) => surprise(l, onboarding))
              smile()
            }}
            accessibilityRole="button"
            accessibilityLabel="Surprise me"
            style={styles.side}
          >
            <View style={styles.sideBtn}>
              <AppText variant="title">🎲</AppText>
            </View>
            <AppText
              variant="caption"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={styles.sideLabel}
            >
              Surprise me
            </AppText>
          </Pressable>
          <Pressable
            onPress={tap}
            accessibilityRole="image"
            accessibilityLabel={`${look.name || 'Your sheep'}. Tap to say hi`}
            style={[
              styles.ring,
              {
                backgroundColor: ringColor(look.ring),
                width: ringSize,
                height: ringSize,
                borderRadius: ringSize / 2,
              },
            ]}
          >
            <View pointerEvents="none">
              <LambView view="front" size={Math.round(ringSize * 0.92)} look={look} mood={mood} />
            </View>
            {bubble ? (
              <View style={styles.bubble} pointerEvents="none">
                <AppText variant="caption" testID="creator-bubble" style={styles.bubbleText}>
                  {bubble}
                </AppText>
              </View>
            ) : null}
          </Pressable>
          <Pressable
            onPress={() => {
              setLook((l) => setLashes(l, !l.lashes))
              smile()
            }}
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
          maxFontSizeMultiplier={TEXT_CAP}
          value={look.name}
          onChangeText={(name) => setLook((l) => ({ ...l, name: name.slice(0, NAME_MAX) }))}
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
          style={styles.chipsRow}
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
              <AppText variant="body" style={[styles.chipText, cat === c.id && styles.chipTextOn]}>
                {c.label}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
        <ScrollView
          testID="creator-tiles"
          style={styles.tiles}
          contentContainerStyle={styles.grid}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {options.filter((o) => inCloset(cat, o.id)).map((o) => (
            <Tile
              key={o.id}
              label={o.label}
              selected={look[cat] === o.id}
              locked={!onboarding && !owns(cat, o.id)}
              price={priceOf(cat, o.id)}
              onPress={() => (!onboarding && !owns(cat, o.id) ? onLocked?.(cat, o.id) : pick(o.id))}
            >
              {o.art}
            </Tile>
          ))}
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flexGrow: 1 },
  scene: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  close: {
    position: 'absolute',
    left: spacing.md,
    top: spacing.xs,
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
  bubble: {
    position: 'absolute',
    top: -6,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  bubbleText: { color: colors.Ink, fontWeight: '700' },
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
  // flex: 1 gives the panel the space between the scene and the footer; the tiles scroll inside it.
  panel: {
    flex: 1,
    backgroundColor: sky.panel,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.md - 6,
  },
  chipsRow: { flexGrow: 0 },
  chips: { gap: spacing.xs },
  tiles: { flex: 1 },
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
  // Tiles start at the top, with room for the check on their corner; the bottom padding lets the last row clear the footer
  // button. Four to a row, with their gaps, down to a 320 pt phone.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    gap: spacing.xs,
    paddingTop: 6,
    paddingBottom: spacing.lg,
  },
  tile: {
    width: '22.9%',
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
  tileLocked: { opacity: 0.4 },
  price: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  lock: { backgroundColor: sky.chip },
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
