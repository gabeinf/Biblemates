/**
 * Per-sheep tints for the Rive sheep (biblemates-sheep-v2.riv). The file has one color property per fill color of
 * the sheep (`tint_<base hex>`); a tint is the CSS filter from the Circle reference applied to each base color
 * (the lab tints with CSS filters), written to those properties. Static art (web, reduce-motion) uses the same
 * filter directly.
 */
export type TintStep =
  | { sepia: number }
  | { saturate: number }
  | { brightness: number }
  | { contrast: number }
  | { grayscale: number }
  | { hueRotate: number }
export type SheepTint = readonly TintStep[]

/** Base fill colors of biblemates-sheep-v2.riv (ViewModel `Sheep`, color properties `tint_<hex>`). */
export const TINT_HEXES = [
  '1c130e',
  '654633',
  '8fcff0',
  'a0613f',
  'a08272',
  'af6d4d',
  'b57654',
  'b77352',
  'bb7656',
  'bb7b58',
  'd49a74',
  'd9a07c',
  'd9a380',
  'dda986',
  'e9677a',
  'e9f7ff',
  'f4907c',
  'fae2bd',
  'fefaf5',
  'ffffff',
] as const

/** Circle reference tints: the two scene sheep (circle.template.html) and the five member head tints (circle.wire.js). */
export const SHEEP_TINTS = {
  none: [],
  friend: [{ sepia: 0.55 }, { saturate: 1.5 }, { brightness: 0.98 }],
  sleeper: [{ brightness: 0.62 }, { contrast: 1.1 }, { saturate: 0.85 }],
} as const satisfies Record<string, SheepTint>

/** Member i wears tint TINT_ORDER[i] (the lab's: You 0, Rachel 2, Gideon 1, Naomi 4, Ezra 3, Lydia 0); members have no stored tint. */
export const TINT_ORDER = [0, 2, 1, 4, 3, 0] as const

/** The scene sheep's tints (lab `stint`), same indices as MEMBER_TINTS, and what a sleeping sheep adds. */
export const SCENE_TINTS: readonly SheepTint[] = [
  [],
  SHEEP_TINTS.friend,
  [{ grayscale: 0.9 }, { brightness: 0.62 }, { contrast: 1.1 }],
  [{ grayscale: 0.7 }, { brightness: 0.95 }],
  [{ sepia: 0.3 }, { hueRotate: -14 }, { saturate: 1.5 }],
]
const ASLEEP: SheepTint = [{ brightness: 0.7 }, { saturate: 0.85 }]
export const sceneTint = (i: number, asleep: boolean): SheepTint => [
  ...SCENE_TINTS[TINT_ORDER[i % TINT_ORDER.length]],
  ...(asleep ? ASLEEP : []),
]

export const MEMBER_TINTS: readonly SheepTint[] = [
  [],
  [{ sepia: 0.55 }, { saturate: 1.5 }],
  [{ brightness: 0.65 }],
  [{ grayscale: 0.7 }, { brightness: 0.95 }],
  [{ sepia: 0.3 }, { hueRotate: -14 }, { saturate: 1.5 }],
]

type Rgb = readonly [number, number, number]
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const m3 = (m: readonly number[], [r, g, b]: Rgb): Rgb => [
  m[0] * r + m[1] * g + m[2] * b,
  m[3] * r + m[4] * g + m[5] * b,
  m[6] * r + m[7] * g + m[8] * b,
]

/** One CSS filter function on a linear-light-free sRGB triple in 0..1 (the Filter Effects spec matrices). */
function step(c: Rgb, s: TintStep): Rgb {
  if ('brightness' in s)
    return [clamp(c[0] * s.brightness), clamp(c[1] * s.brightness), clamp(c[2] * s.brightness)]
  if ('contrast' in s) {
    const k = s.contrast
    return [0, 1, 2].map((i) => clamp(k * c[i] + (0.5 - 0.5 * k))) as unknown as Rgb
  }
  if ('grayscale' in s) {
    const a = 1 - clamp(s.grayscale)
    return m3(
      [
        0.2126 + 0.7874 * a,
        0.7152 - 0.7152 * a,
        0.0722 - 0.0722 * a,
        0.2126 - 0.2126 * a,
        0.7152 + 0.2848 * a,
        0.0722 - 0.0722 * a,
        0.2126 - 0.2126 * a,
        0.7152 - 0.7152 * a,
        0.0722 + 0.9278 * a,
      ],
      c,
    ).map(clamp) as unknown as Rgb
  }
  if ('sepia' in s) {
    const a = 1 - clamp(s.sepia)
    return m3(
      [
        0.393 + 0.607 * a,
        0.769 - 0.769 * a,
        0.189 - 0.189 * a,
        0.349 - 0.349 * a,
        0.686 + 0.314 * a,
        0.168 - 0.168 * a,
        0.272 - 0.272 * a,
        0.534 - 0.534 * a,
        0.131 + 0.869 * a,
      ],
      c,
    ).map(clamp) as unknown as Rgb
  }
  if ('saturate' in s) {
    const v = s.saturate
    return m3(
      [
        0.213 + 0.787 * v,
        0.715 - 0.715 * v,
        0.072 - 0.072 * v,
        0.213 - 0.213 * v,
        0.715 + 0.285 * v,
        0.072 - 0.072 * v,
        0.213 - 0.213 * v,
        0.715 - 0.715 * v,
        0.072 + 0.928 * v,
      ],
      c,
    ).map(clamp) as unknown as Rgb
  }
  const r = (s.hueRotate * Math.PI) / 180
  const cos = Math.cos(r)
  const sin = Math.sin(r)
  return m3(
    [
      0.213 + cos * 0.787 - sin * 0.213,
      0.715 - cos * 0.715 - sin * 0.715,
      0.072 - cos * 0.072 + sin * 0.928,
      0.213 - cos * 0.213 + sin * 0.143,
      0.715 + cos * 0.285 + sin * 0.14,
      0.072 - cos * 0.072 - sin * 0.283,
      0.213 - cos * 0.213 - sin * 0.787,
      0.715 - cos * 0.715 + sin * 0.715,
      0.072 + cos * 0.928 + sin * 0.072,
    ],
    c,
  ).map(clamp) as unknown as Rgb
}

/** `tint` applied to a 6-digit hex color; the result as 6-digit hex. */
export function tintHex(hex: string, tint: SheepTint): string {
  let c: Rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Rgb
  for (const s of tint) c = step(c, s)
  return c
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
}

/** Signed 32-bit ARGB (opaque), the value a Rive color property takes. */
export const argbInt = (hex: string) => 0xff000000 | parseInt(hex, 16) | 0

type ColorSetter = { set: (v: number) => void }
type TintTarget = { colorProperty: (path: string) => ColorSetter | undefined } | null | undefined

/** Writes the tinted base colors to the sheep's color properties. Returns how many properties were set. */
export function setSheepTint(instance: TintTarget, tint: SheepTint): number {
  if (!instance) return 0
  let n = 0
  for (const hex of TINT_HEXES) {
    try {
      const prop = instance.colorProperty(`tint_${hex}`)
      if (!prop) continue
      prop.set(argbInt(tintHex(hex, tint)))
      n++
    } catch {
      // the runtime could not set this color; the base color stays
    }
  }
  return n
}

/** The same tint as an RN `filter` style, for the static art (web, reduce-motion). */
export const tintFilter = (tint: SheepTint) =>
  tint.length
    ? tint.map((s) => ('hueRotate' in s ? { hueRotate: `${s.hueRotate}deg` } : s))
    : undefined
