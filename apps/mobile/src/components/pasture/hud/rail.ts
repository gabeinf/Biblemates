/** The rules of the tool button: what is on the rail, where, and what picking one does. */
import { type Farm, type Tool } from '@biblemates/pasture'
import type { Stage } from '../stage'
import { farm, run, setUi } from '../store'

export type RailKey = 'bag' | 'hoe' | 'axe' | 'pick' | 'seed' | 'water' | 'build'

/** Only what the player owns, under the bag. */
export const railKeys = (f: Farm): RailKey[] => [
  'bag',
  ...(['hoe', 'axe', 'pick', 'seed', 'water', 'build'] as const).filter((k) => f.st.own[k]),
]

/** Design px, as the design lays it out: 8 padding, items 50 high, 6 apart, 8 more under the bag. */
export const RAIL = { x: 221, width: 70, pad: 8, item: 50, gap: 6, under: 8 }
export function railBox(keys: RailKey[], stage: Stage) {
  const { pad, item, gap, under } = RAIL,
    height = pad * 2 + keys.length * item + (keys.length - 1) * gap + (keys.length > 1 ? under : 0)
  return { x: RAIL.x, y: stage.height / 2 - height / 2, w: RAIL.width, h: height }
}
/** The tool under a point of the screen, in design px. */
export function toolAt(keys: RailKey[], stage: Stage, x: number, y: number): RailKey | null {
  const box = railBox(keys, stage)
  if (x < box.x + RAIL.pad || x > box.x + box.w - RAIL.pad) return null
  let top = box.y + RAIL.pad
  for (const [i, k] of keys.entries()) {
    if (y >= top && y <= top + RAIL.item) return k
    top += RAIL.item + RAIL.gap + (i === 0 ? RAIL.under : 0)
  }
  return null
}

/** A tool taken from the rail. The one in hand goes back. */
export function pickTool(k: RailKey) {
  setUi({ rail: false })
  if (k === 'build') return setUi({ build: { mode: 'place', k: null, cat: 0 } })
  if (k === 'bag') return setUi({ sheet: { k: 'bag' } })
  hold(farm().st.tool === k ? 'hand' : k)
}
export const hold = (tool: Tool) => void run((f) => void (f.st.tool = tool))

/** A press this short only opens the rail; so does one that never leaves where it began. */
export const TAP_MS = 220
export const SLIDE = 10

/** Mixed first, then what is owned, plantable before the rest. */
export const seedKeys = (f: Farm, order: string[]) => [
  'mixed',
  ...order
    .filter((k) => f.st.seeds[k])
    .sort((a, b) => Number(f.canPlant(b)) - Number(f.canPlant(a))),
]

/** Where a strip `view` wide, now at `x`, must stand to show a packet whole, `edge` away from its ends. */
export function intoView(p: { x: number; w: number }, x: number, view: number, edge: number) {
  if (p.x - edge < x) return Math.max(0, p.x - edge)
  return Math.max(x, p.x + p.w + edge - view)
}

const SHORT: Record<string, string> = {
  Pomegranate: 'Pomegr.',
  Strawberries: 'Strawb.',
  Cranberries: 'Cranb.',
  Blueberries: 'Blueb.',
  Sunflowers: 'Sunfl.',
}
/** A crop's name, short enough for the tool button. */
export const shortName = (name: string) => {
  const word = name.split(' ')[0]!
  return SHORT[word] ?? word
}

export const clockText = (h: number) => {
  const hours = Math.floor(h),
    m = Math.floor((h - hours) * 60)
  return `${hours % 12 || 12}:${String(m).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`
}

export const CHAPTERS = [
  '',
  'The lamp still on',
  'Water in the well',
  'Smoke in the chimneys',
  'The vineyard gate',
  'The long table',
]
