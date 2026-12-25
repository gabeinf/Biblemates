/**
 * The look of a player's sheep (`profiles.sheep_look`): ids, defaults, validation and the colours the Rive file needs.
 * Rive side: assets/rive/sheep.riv view model `Sheep` (enums hat/glasses/neck, boolean lashes, colour props `tint_<hex>`).
 * Unknown ids always fall back to the default, so an old client never breaks on a newer look.
 */
import { RINGS, SKINS, WOOLS } from '../theme/sheep'
import { NOT_IN_RIV } from './rive-contract'
import { TINT_HEXES } from './sheep-tint'

export { WOOLS, SKINS, RINGS }
export const BLUSHES = ['none', 'pink', 'coral'] as const
export const HATS = [
  'none',
  'straw',
  'headcloth',
  'crown',
  'party',
  'beanie',
  'halo',
  'flowers',
  'star',
] as const
export const GLASSES = ['none', 'round', 'sun', 'heart'] as const
export const NECKS = ['none', 'scarf', 'bow', 'bell', 'bandana', 'wreath'] as const
/** The skins the onboarding step offers (no stone or snow). */
export const ONBOARDING_SKINS = ['tan', 'caramel', 'cocoa', 'rose'] as const

export type SheepLook = {
  name: string
  wool: (typeof WOOLS)[number]['id']
  skin: (typeof SKINS)[number]['id']
  blush: (typeof BLUSHES)[number]
  hat: (typeof HATS)[number]
  glasses: (typeof GLASSES)[number]
  neck: (typeof NECKS)[number]
  ring: (typeof RINGS)[number]['id']
  /** true = the girl variant: lashes, shorter proportions, rosy cheeks. */
  lashes: boolean
}

export const DEFAULT_LOOK: SheepLook = {
  name: 'Woolly',
  wool: 'cream',
  skin: 'tan',
  blush: 'pink',
  hat: 'none',
  glasses: 'none',
  neck: 'none',
  ring: 'sun',
  lashes: false,
}
/** Backdrop colour of a look's ring. */
export const ringColor = (id: SheepLook['ring']) => RINGS.find((r) => r.id === id)!.hex
export const NAME_MAX = 14

const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : d

/** Any stored value -> a valid look. Never throws. */
export function parseLook(raw: unknown): SheepLook {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const d = DEFAULT_LOOK
  const name = typeof o.name === 'string' ? o.name.trim().slice(0, NAME_MAX) : ''
  return {
    name: name || d.name,
    wool: pick(
      WOOLS.map((w) => w.id),
      o.wool,
      d.wool,
    ),
    skin: pick(
      SKINS.map((s) => s.id),
      o.skin,
      d.skin,
    ),
    blush: pick(BLUSHES, o.blush, d.blush),
    hat: pick(HATS, o.hat, d.hat),
    glasses: pick(GLASSES, o.glasses, d.glasses),
    neck: pick(NECKS, o.neck, d.neck),
    ring: pick(
      RINGS.map((r) => r.id),
      o.ring,
      d.ring,
    ),
    lashes: o.lashes === true,
  }
}

/** The gender toggle: girl turns lashes on and gives rosy cheeks (pink if there were none); back to boy drops both. */
export function setLashes(look: SheepLook, lashes: boolean): SheepLook {
  return { ...look, lashes, blush: lashes ? (look.blush === 'none' ? 'pink' : look.blush) : 'none' }
}

const NAMES = ['Woolly', 'Clover', 'Biscuit', 'Nibbles', 'Daisy', 'Pip', 'Maple', 'Cotton']
/** Surprise me: wool, skin, blush, hat, glasses, neck, backdrop and a name. `rnd` is injectable for tests. */
export function randomLook(look: SheepLook, rnd: () => number = Math.random): SheepLook {
  const one = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)]
  return setLashes(
    {
      ...look,
      name: one(NAMES),
      wool: one(WOOLS).id,
      skin: one(SKINS).id,
      blush: one(BLUSHES),
      hat: one(HATS),
      glasses: rnd() < 0.5 ? 'none' : one(GLASSES),
      neck: rnd() < 0.4 ? 'none' : one(NECKS),
      ring: one(RINGS).id,
    },
    look.lashes,
  )
}

/** The onboarding creator's Surprise me: only wool, face (the four onboarding skins) and cheeks change. Hat, glasses, neck, ring and the typed name stay. */
export function randomOnboardingLook(look: SheepLook, rnd: () => number = Math.random): SheepLook {
  const one = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)]
  const blush = one(BLUSHES)
  return {
    ...look,
    wool: one(WOOLS).id,
    skin: one(ONBOARDING_SKINS),
    blush: look.lashes && blush === 'none' ? 'pink' : blush,
  }
}

// ---------------------------------------------------------------- colours for the Rive file
type Rgb = [number, number, number]
const toRgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
const toHex = (c: Rgb) =>
  c
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
const mix = (a: Rgb, b: Rgb, t: number): Rgb =>
  [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Rgb
function toHsl([r, g, b]: Rgb): Rgb {
  r /= 255
  g /= 255
  b /= 255
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    l = (mx + mn) / 2,
    d = mx - mn
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
function fromHsl(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  return [0, 8, 4].map((n) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))) as Rgb
}

/**
 * Wool swirls and the fringe line are a shade of the wool. Contrast is held steady whatever the colour: light wool gets a
 * warm darker swirl, dark wool (charcoal, chocolate) a lighter one, so the swirls read on every colour and never fight it.
 */
export function woolTones(hex: string): { base: string; swirl: string } {
  const [h, sat, l] = toHsl(toRgb(hex))
  const swirl =
    l > 0.5 ? fromHsl(h, Math.min(1, sat + 0.04), l - 0.1) : fromHsl(h, sat * 0.8, l + 0.17)
  return { base: hex.slice(1).toLowerCase(), swirl: toHex(swirl) }
}

/** Base colours baked into sheep.riv (each is one `tint_<hex>` colour property). */
const WOOL_BASE = 'fefaf5'
const WOOL_SWIRL = 'fae2bd'
const SKIN_BASE = 'dda986'
/** Every face, ear and leg tone of the tan sheep; recoloured by the same per-channel ratio so the shading keeps its contrast. */
const SKIN_TONES = [
  'dda986',
  'd49a74',
  'd9a07c',
  'd9a380',
  'a08272',
  'af6d4d',
  'b77352',
  'bb7656',
  'a0613f',
  'b57654',
  'bb7b58',
  '654633',
] as const
const BLUSH_BASE = ['f4907c', 'e9677a'] as const
const BLUSH_COLORS = { pink: ['f4907c', 'e9677a'], coral: ['ff8e72', 'f0705a'] } as const

const argb = (hex: string, a = 255) => (a << 24) | parseInt(hex, 16) | 0

/** `tint_<hex>` colour property -> signed ARGB for a look. The default look yields the file's own colours. */
export function lookColors(look: SheepLook): Record<string, number> {
  const out: Record<string, number> = {}
  const wool = woolTones(WOOLS.find((w) => w.id === look.wool)!.hex)
  out[`tint_${WOOL_BASE}`] = argb(look.wool === 'cream' ? WOOL_BASE : wool.base)
  out[`tint_${WOOL_SWIRL}`] = argb(look.wool === 'cream' ? WOOL_SWIRL : wool.swirl)
  const target = toRgb(SKINS.find((s) => s.id === look.skin)!.hex)
  const base = toRgb(`#${SKIN_BASE}`)
  for (const t of SKIN_TONES) {
    const c = toRgb(`#${t}`)
    // channel ratio keeps each tone's shading; the cap keeps it from clipping on pale skins
    out[`tint_${t}`] = argb(
      look.skin === 'tan' ? t : toHex(c.map((v, i) => v * (target[i] / base[i])) as Rgb),
    )
  }
  // `none` paints the cheeks in the face colour (a colour property's alpha is not honoured by the runtime)
  BLUSH_BASE.forEach((b, i) => {
    out[`tint_${b}`] =
      look.blush === 'none'
        ? out[`tint_${SKIN_BASE}`]
        : argb(look.blush === 'pink' ? b : BLUSH_COLORS.coral[i])
  })
  return out
}

type Prop<V> = { set: (v: V) => void } | undefined
type LookTarget =
  | {
      colorProperty: (p: string) => Prop<number>
      enumProperty: (p: string) => Prop<string>
      booleanProperty: (p: string) => Prop<boolean>
    }
  | null
  | undefined

/** A look's colours with `shade` of their light taken away, and with them the eyes, which no look recolours. */
// shortcut: hats, glasses and neckwear have no colour property in sheep.riv and stay bright; add some to dim those too
export function shadedColors(look: SheepLook, shade: number): Record<string, number> {
  const all = {
    ...Object.fromEntries(TINT_HEXES.map((hex) => [`tint_${hex}`, argb(hex)])),
    ...lookColors(look),
  }
  const part = (v: number, bits: number) => Math.round(((v >> bits) & 255) * (1 - shade)) << bits
  return Object.fromEntries(
    Object.entries(all).map(([k, v]) => [k, (255 << 24) | part(v, 16) | part(v, 8) | part(v, 0)]),
  )
}

const drawn = (id: string) => (NOT_IN_RIV.includes(id) ? 'none' : id)

/** Writes a look to a sheep's view-model instance. Each Rive instance has its own, so Circle can show six different looks. */
export function applySheepLook(instance: LookTarget, look: SheepLook, shade = 0): void {
  if (!instance) return
  const colors = shade ? shadedColors(look, shade) : lookColors(look)
  try {
    for (const [name, v] of Object.entries(colors)) instance.colorProperty(name)?.set(v)
    instance.enumProperty('hat')?.set(drawn(look.hat))
    instance.enumProperty('glasses')?.set(look.glasses)
    instance.enumProperty('neck')?.set(drawn(look.neck))
    instance.booleanProperty('lashes')?.set(look.lashes)
  } catch (e) {
    console.warn('sheep: could not apply look', e) // the base look stays
  }
}
