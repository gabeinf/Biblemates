/** What an action just set in motion on the field: a tile that shakes, hops or pops in. Kept for as long as it plays. */
import { useSyncExternalStore } from 'react'
import { key, type Clip, type Fx } from '@biblemates/pasture'
import { farm, onFx } from '../../store'
import { ACT } from './sprites'

export type Move = { id: string; t: 'shake' | 'hop' | 'pop' }
const MS = { shake: 250, hop: 450, pop: 300 }
/** Water falls this long before a seed sprouts. */
const FALL_MS = 420

const moves = new Map<string, Move>()
const falling = new Set<string>()
const born = new Map<string, number>()
const listeners = new Set<() => void>()
let version = 0

const later = (ms: number, then: () => void) =>
  setTimeout(() => {
    then()
    version++
    listeners.forEach((l) => l())
  }, ms)

export function move(at: string, t: Move['t']) {
  const m = { id: `${at} ${t}${++version}`, t }
  moves.set(at, m)
  listeners.forEach((l) => l())
  // a frame or two longer: it starts when the UI thread first draws it
  later(MS[t] + 50, () => moves.get(at) === m && moves.delete(at))
}
function play(fx: Fx[]) {
  for (const f of fx) {
    if (!('c' in f)) continue
    const at = key(f.c, f.r)
    if (f.t === 'soil') move(at, 'pop')
    else if (f.t === 'shake') move(at, 'shake')
    else if (f.t === 'place') move(at, 'hop')
    else if (f.t === 'water') {
      if (farm().at(f.c, f.r)?.p?.g) move(at, 'hop')
      else {
        falling.add(at)
        later(FALL_MS, () => falling.delete(at))
      }
    } else if (f.t === 'plant' || f.t === 'pick') born.set(at, (born.get(at) ?? 0) + 1)
  }
}
/** Listens to every action from now on. */
export const playMoves = () => onFx(play)

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
/** Redraws when a move starts or ends. */
export const useMoves = () => useSyncExternalStore(subscribe, () => version)
export const moveAt = (at: string) => moves.get(at)
export const isFalling: ReadonlySet<string> = falling
/** How many plants this tile has had: the next one starts its growth anew. */
export const bornAt = (at: string) => born.get(at) ?? 0

const EASE = [0.25, 0.1, 0.25, 1],
  SPRING = [0.34, 1.6, 0.5, 1]
/** The motion itself, around the middle of a box `w` x `h`. */
export function moveClip(t: Move['t'], w: number, h: number): Clip {
  const one = { n: ACT, d: MS[t], delay: 0, it: 1, o: [w / 2, h / 2] as [number, number] }
  if (t === 'shake')
    return {
      an: [
        {
          ...one,
          p: 'tr',
          k: [
            [0, 0, 0, 0],
            [0.3, -2, 0, -6],
            [0.7, 2, 0, 6],
            [1, 0, 0, 0],
          ],
          e: [EASE, EASE, EASE],
        },
      ],
    }
  if (t === 'hop')
    return {
      an: [
        {
          ...one,
          p: 'ts',
          k: [
            [0, 0, 0, 1, 1],
            [0.4, 0, -4, 1.06, 1.06],
            [1, 0, 0, 1, 1],
          ],
          e: [SPRING, SPRING],
        },
      ],
    }
  return {
    an: [
      {
        ...one,
        p: 'so',
        k: [
          [0, 0.5, 0.5, 0],
          [1, 1, 1, 1],
        ],
        e: [SPRING],
      },
    ],
  }
}
