/**
 * Who is in the circle today, as one pure function: who is shown, who counts, who is in, who rests, and which words fit. Every
 * screen that shows people, "x of y" or a streak line takes them from here, so two of them can never disagree. The facts are
 * the server's (`counts` and `rest` of streak_open and circle_tonight); nothing here decides them.
 */
import { firstName } from './circle-fire'

export type Person = {
  id: string
  name: string | null
  /** Studied today: the flame burns. */
  in: boolean
  /** The day waits for them. Missing on a server without the shared streak: it waits for everyone. */
  counts?: boolean
  /** Nothing for three days. */
  rest?: boolean
}
/**
 * in: studied. open: the day waits for them. rest: shown asleep, not waited for. new: joined today, waited for from tomorrow.
 */
export type SeatState = 'in' | 'open' | 'rest' | 'new'
export type SeatOf = { id: string; you: boolean; label: string; state: SeatState }

export type CircleNow = {
  /** Everyone, you first. */
  seats: SeatOf[]
  in: number
  of: number
  /** Nobody but you in the circle, or no circle at all. */
  solo: boolean
  /** Nobody else counts today: the words speak to one person. The friends who rest are still shown. */
  alone: boolean
  /** Everyone who counts is in. */
  all: boolean
}

const stateOf = (p: Person): SeatState =>
  p.in ? 'in' : (p.counts ?? true) ? 'open' : p.rest ? 'rest' : 'new'

/** First names; two who share one get the first letter of their last name, and a number if that is the same too. */
function labels(people: readonly Person[], youId: string) {
  const first = people.map((p) => (p.id === youId ? 'You' : firstName(p.name)))
  const full = first.map((name, i) => {
    const last = people[i].name?.trim().split(/\s+/).slice(1).at(-1)
    return last && first.filter((n) => n === name).length > 1 ? `${name} ${[...last][0]}.` : name
  })
  return full.map((name, i) => {
    const nth = full.slice(0, i).filter((n) => n === name).length + 1
    return nth > 1 ? `${name} ${nth}` : name
  })
}

export function circleNow(people: readonly Person[], youId: string): CircleNow {
  const names = labels(people, youId)
  const seats = people.map((p, i) => ({
    id: p.id,
    you: p.id === youId,
    label: names[i],
    state: stateOf(p),
  }))
  const waited = seats.filter((s) => s.state === 'in' || s.state === 'open')
  const isIn = waited.filter((s) => s.state === 'in').length
  return {
    seats,
    in: isIn,
    of: waited.length,
    solo: seats.length <= 1,
    alone: !waited.some((s) => !s.you),
    all: isIn > 0 && isIn === waited.length,
  }
}

// ---------------------------------------------------------------- words
export const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
/** "1 of 2 is in", "3 of 4 are in". Only where somebody else counts too. supabase/functions/_shared/words.ts says the same. */
export const inLine = (c: Pick<CircleNow, 'in' | 'of'>) =>
  c.in === 0 ? 'Nobody is in yet' : `${c.in} of ${c.of} ${c.in === 1 ? 'is' : 'are'} in`
/** The pill of the Circle tab: only for someone who is not alone, and only once the number is known. */
export const dayChip = (n: number) => `Day ${n} together`

/** Why there are friends on the screen who are not waited for. */
function restLine(c: CircleNow) {
  const others = c.seats.filter((s) => !s.you)
  const rest = others.filter((s) => s.state === 'rest')
  if (rest.length === 1) return `${rest[0].label} is resting`
  if (rest.length > 1) return `${rest.length} friends are resting`
  if (others.length === 1) return `${others[0].label} counts from tomorrow`
  return others.length ? `${others.length} friends count from tomorrow` : ''
}

/** The fire card. `invite`: the way on for someone with nobody to nudge. */
export function fireWords(c: CircleNow): { title: string; subtitle: string; invite: boolean } {
  const you = c.seats.find((s) => s.you)
  if (c.alone)
    return you?.state === 'in'
      ? { title: 'Your fire is lit.', subtitle: restLine(c), invite: c.solo }
      : { title: 'Tonight’s fire', subtitle: 'One study lights it', invite: c.solo }
  return c.all
    ? { title: 'Bonfire night', subtitle: 'Everyone is here. Bonfire!', invite: false }
    : { title: 'Tonight’s fire', subtitle: inLine(c), invite: false }
}

/** What a screen reader says of a member's place in the row, where a tap on a friend nudges. */
export function seatWords(s: SeatOf, nudged: boolean, byStudy: boolean) {
  if (s.state === 'in') return `${s.label}, lit the fire`
  if (s.you)
    return `You, asleep. ${byStudy ? 'Finish one study to light your fire' : 'Light the fire'}`
  const how = s.state === 'rest' ? 'resting' : s.state === 'new' ? 'new today' : 'asleep'
  return nudged ? `${s.label}, nudge sent` : `${s.label}, ${how}. Send a nudge`
}

// ---------------------------------------------------------------- places
/** Seats at the fire. A circle from before the limit of six has more people: they are all in the row and in every count. */
export const FIRE_SEATS = 6
type Slot = readonly [x: number, y: number, w: number, h: number]
const mirror = ([x, y, w, h]: Slot): Slot => [299 - x - w, y, w, h]
/** Of a sheep's square picture: where its head is, and all of it down to the feet (without a hat). */
export const HEAD = [0.16, 0.1, 0.84, 0.66] as const
export const BODY = [0.16, 0.1, 0.84, 0.98] as const

const pair = (s: Slot) => [s, mirror(s)] as const
/**
 * Where each sheep stands (reference px, the scene is 299 x 262) for a circle of 1 to 6: you left of the fire, the second right of
 * it, the rest smaller and further back, each beside the one in front, so that every head is clear. A member keeps their side as others join.
 */
export const SHEEP_SLOTS: Record<number, readonly Slot[]> = {
  1: [[8, 128, 104, 100]],
  2: [
    [8, 128, 104, 100],
    [188, 130, 100, 98],
  ],
  3: [
    [8, 128, 104, 100],
    [188, 130, 100, 98],
    [110, 84, 78, 72],
  ],
  4: [...pair([4, 134, 92, 90]), ...pair([74, 100, 60, 58])],
  5: [...pair([4, 138, 88, 86]), ...pair([72, 104, 58, 56]), [121, 82, 57, 55]],
  6: [...pair([24, 146, 80, 78]), ...pair([76, 102, 56, 54]), ...pair([-5, 102, 56, 54])],
}

/** The row of portraits: at most six on a line, centred. Reference px between the middles of two, in the panel's 275. */
export const PER_LINE = 6
/** The lines of the row. Real rows, not a wrap: on a phone six rounded places are a hair wider than the line, and the sixth fell off. */
export const linesOf = <T>(seats: readonly T[]): T[][] =>
  Array.from({ length: Math.ceil(seats.length / PER_LINE) }, (_, i) =>
    seats.slice(i * PER_LINE, (i + 1) * PER_LINE),
  )
export const rowPitch = (n: number) => (Math.min(n, PER_LINE) >= 6 ? 45.8 : 55)
