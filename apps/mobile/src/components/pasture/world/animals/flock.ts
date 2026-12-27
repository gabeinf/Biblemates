/** Who is out, where each may walk, who sleeps and what each one says. Pure rules; the words come from `PA`. */
import { BN, COLS, PA, ROWS, scenery, type Farm } from '@biblemates/pasture'
import { GUIDE_TOWN } from '../../stage'
import type { Phase, Ui } from '../../store'

export type Folk = {
  n: string
  w: 'farm' | 'pond' | 'town' | 'dk' | 'site' | 'coop'
  k: string
  ch?: number
  role: string
  hi: string[]
  t: [string, string, string][]
}
export type Ok = (c: number, r: number) => boolean
export type Member = {
  name: string
  f: Folk
  kind: 'sheep' | 'critter' | 'barnaby'
  /** Clips are `walker/<key>/<state>`. */
  key: string
  svg: () => string
  /** Its box, design px. */
  w: number
  h: number
  /** Where it starts. */
  c: number
  r: number
  /** Which sheep of how many, for the night watch. `of` is 0 for everyone else. */
  n: number
  of: number
  ok: Ok
}

const FOLK = PA.FOLK as Folk[]
/** Sheep out by chapter, once the guide is over. */
const BY_CHAPTER = [0, 5, 6, 8, 10, 12]

export const isSheep = (f: Folk) => /^s/.test(f.k)
/** In the evening and late at night the flock keeps near the house. */
export const gathers = (p: Phase) => p === 'eve' || p === 'late'

/** Open grass: no soil, no debris, no building, and only flat pieces (paths, gates) underfoot. */
export const free =
  (farm: Farm): Ok =>
  (c, r) => {
    if (!farm.open(c, r)) return false
    const t = farm.at(c, r)
    return !(t && (t.s || t.d || (t.o && !PA.D[t.o].flat)))
  }

/** The nearest tile that will do, rows counting a little more than columns. */
export function nearest(ok: Ok, c: number, r: number): [number, number] {
  let best: [number, number, number] | null = null
  for (let y = 2; y < ROWS; y++)
    for (let x = 0; x < COLS; x++)
      if (ok(x, y)) {
        const d = Math.abs(x - c) + Math.abs(y - r) * 1.5
        if (!best || d < best[2]) best = [x, y, d]
      }
  return best ? [best[0], best[1]] : [c, r]
}

/**
 * There is one Barnaby. True while something else draws him: his cart, a card he speaks on, or the shop he keeps. Then he is
 * not out walking.
 */
export function barnabyBusy({ cart, ride, scene, sheet }: Ui): boolean {
  if (cart || ride) return true
  if (sheet?.k === 'shop') return sheet.shop === 'barn' || sheet.shop === 'story'
  if (scene?.k === 'talk') return scene.who === 'Barnaby'
  if (scene?.k === 'morning') return !scene.paid
  if (scene?.k === 'story') return scene.beats.some((b) => !b.art)
  return scene?.k === 'intro' || scene?.k === 'chapter' || scene?.k === 'season'
}

/** `parked`: Barnaby came home with the cart overnight, and waits by the house. */
export function cast(farm: Farm, phase: Phase, parked = false): Member[] {
  const { st } = farm,
    grass = free(farm),
    together = gathers(phase),
    atHome = st.g < GUIDE_TOWN, // Barnaby waits by his barn until he reopens the shop in town
    sheep = !st.barn ? 0 : !st.wellok ? 1 : st.g < 99 ? 2 : BY_CHAPTER[st.ch]
  const plaza: Ok = (x, y) => x >= 1 && x <= 13 && y >= 3 && y <= 4
  const porch: Ok = (x, y) => x >= BN + 2 && x <= BN + 5 && y === 3
  const bank: Ok = (x, y) => x >= 46 && x <= 56 && y >= 9 && y <= 11 && grass(x, y)

  const member = (f: Folk, ok: Ok, c: number, r: number, extra?: Partial<Member>): Member => {
    const kind = f.w === 'dk' ? 'barnaby' : isSheep(f) ? 'sheep' : 'critter'
    const [at, row] = f.w === 'site' || ok(c, r) ? [c, r] : nearest(ok, c, r)
    return {
      name: f.n,
      f,
      kind,
      key: kind === 'sheep' ? `sheep${f.k[1]}` : f.n.toLowerCase(),
      svg:
        kind === 'barnaby'
          ? PA.mini
          : kind === 'sheep'
            ? () => scenery.qsvg(+f.k[1])
            : PA.critter[f.k],
      w: kind === 'barnaby' ? 31 : kind === 'sheep' ? 22 : 24,
      h: kind === 'barnaby' ? 32 : 17.5,
      c: at,
      r: row,
      n: 0,
      of: 0,
      ok,
      ...extra,
    }
  }
  const barnaby = FOLK.find((f) => f.w === 'dk')!
  return [
    member(barnaby, atHome || parked ? porch : plaza, atHome || parked ? BN + 3 : 3, 3),
    ...FOLK.filter((f) => f.w === 'farm')
      .slice(0, sheep)
      .map((f, i) =>
        member(
          f,
          grass,
          together ? 69 + ((i * 2) % 9) : 75 - i * 5,
          together ? 3 + (i % 4) : 3 + ((i * 3) % 8),
          { n: i, of: sheep },
        ),
      ),
    ...(st.g < 99
      ? []
      : FOLK.filter((f) => f.w === 'pond' && st.ch >= f.ch!).map((f) => member(f, bank, 51, 10))),
    // Noa stands at whatever she is building
    ...st.bl
      .filter((b) => !b.done)
      .map((b) =>
        member(
          FOLK.find((f) => f.n === 'Noa')!,
          () => false,
          b.c + 1.7,
          b.r + 2,
          { w: 36, h: 29 },
        ),
      ),
    ...(atHome
      ? []
      : FOLK.filter((f) => f.w === 'town' && st.ch >= (f.ch ?? 1)).map((f, i) =>
          member(f, plaza, [8, 11, 6][i], [4, 3, 4][i]),
        )),
  ]
}

/** Late at night one sheep keeps watch, a different one each day. */
export function sleepy(
  { n, of }: Pick<Member, 'n' | 'of'>,
  day: number,
  hour: number,
  phase: Phase,
): boolean {
  if (!of) return phase === 'late' || (phase === 'dawn' && hour < 5.7)
  const watch = day % of
  if (phase === 'late') return n !== watch
  if (phase === 'eve') return hour > 20.5 && n % 2 === (watch + 1) % 2
  return phase === 'dawn' && hour < 6.3 && n % 2 === 0 && n !== watch
}

export type Way = { c: number; r: number; d: number; dx: number }
/** Straight walks of 1 to 3 tiles that stay on tiles it may walk. */
export function ways(ok: Ok, c: number, r: number): Way[] {
  const out: Way[] = []
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    for (let d = 1; d <= 3; d++) {
      const x = c + dx * d,
        y = r + dy * d
      if (!ok(x, y)) break
      out.push({ c: x, r: y, d, dx })
    }
  return out
}

export type Talk = { line: string; verse: string; ref: string; role?: string }
/** What the first talk of a farm day says. */
export function talkOf(f: Folk, farm: Farm, phase: Phase, asleep: boolean): Talk {
  const i = FOLK.indexOf(f),
    day = farm.st.day,
    sheep = isSheep(f),
    pick = <T>(list: T[]) => list[(day + i) % list.length]
  const [line, verse, ref]: [string, string, string] =
    asleep && f.w !== 'dk'
      ? pick(PA.NIGHTTALK)
      : phase === 'late' && sheep
        ? PA.WATCHTALK
        : phase === 'dawn' && sheep
          ? pick(PA.DAWNTALK)
          : sheep && (day + i) % 6 === 0
            ? PA.SEATALK[farm.sea()]
            : pick(f.t)
  return {
    line,
    verse,
    ref,
    role: asleep ? 'Half asleep' : phase === 'late' ? 'On watch' : f.role,
  }
}
/** The short hellos after that, one after another. */
export const helloOf = (f: Folk, asleep: boolean, i: number): string => {
  const list: string[] = asleep ? PA.ZZ : f.hi
  return list[i % list.length]
}
