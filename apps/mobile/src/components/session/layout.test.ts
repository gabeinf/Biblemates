import { describe, expect, it } from '@jest/globals'
import { bodyHeight, squeeze, WORK } from './layout'

/** Screens the card names, with their safe areas. */
const PHONES = [
  [375, 667, 20, 0],
  [393, 852, 59, 34],
  [440, 956, 62, 34],
] as const
const body = ([w, h, top, bottom]: (typeof PHONES)[number], link = true) =>
  bodyHeight(h, { top, bottom }, w / 299, link) / (w / 299)
/** Two lines of 14 and one of 14, at normal text size. */
const WORDS = 42
const given = (l: ReturnType<typeof squeeze>) => l.above + l.sheep + l.strip

describe('a session on every phone', () => {
  it.each(PHONES)('%ix%i: a done screen fits', (...phone) => {
    const room = body(phone)
    expect(414 + WORDS - given(squeeze(room, WORDS))).toBeLessThanOrEqual(room)
  })
  it.each(PHONES)('%ix%i: a step has room for its card', (...phone) => {
    expect(body(phone)).toBeGreaterThan(WORK.top + WORK.least)
  })
  it('a done screen fits with 130% text too, even with a line more; three more scroll on the shortest', () => {
    const big = (lines: number) => lines * 14 * 1.3
    for (const phone of PHONES) {
      const room = body(phone)
      expect(414 + big(4) - given(squeeze(room, big(4)))).toBeLessThanOrEqual(room)
    }
    const room = body(PHONES[0])
    expect(414 + big(6) - given(squeeze(room, big(6)))).toBeGreaterThan(room)
  })
  it('gives up nothing with room, then the room above the sheep first', () => {
    expect(squeeze(500, WORDS)).toEqual({ above: 0, sheep: 0, strip: 0 })
    expect(squeeze(440, WORDS)).toEqual({ above: 16, sheep: 0, strip: 0 })
    expect(squeeze(300, WORDS)).toEqual({ above: 34, sheep: 33, strip: 26 }) // and no more: it scrolls
  })
})
