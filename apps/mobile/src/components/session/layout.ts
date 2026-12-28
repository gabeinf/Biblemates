/** How a session's screens fit a phone. Reference px (299 wide) unless it says pt. */

/** Under the step's card, or the last words of a done screen. */
export const GAP = 14
/** The button with its edge, and the link under it with the space between. */
export const DOCK = 49
export const LINK = 31
/** The least under them on a phone without a home indicator, in pt. */
export const FOOT_MIN = 12
/** The step's card fills what is left under `top`; on a screen shorter than `least` the page scrolls. */
export const WORK = { top: 158, least: 200 }
/** What a short phone (375x667) saves at work: the sheep and its words stand closer to the bar, the card closer to them. */
export const isShort = (screen: number, u: number) => screen / u < 600
export const TIGHT = { sheep: 12, card: 23 }
/** The sheep at work and when done, with the room above it. */
export const SHEEP = { work: 86, done: 129, top: 44 }
/** A done screen without its two texts: the sheep, the title, the strip, the tiles and the gaps between them. */
const STILL = 414

/** The body's height in pt: the screen without the status bar and the button. */
export const bodyHeight = (
  screen: number,
  insets: { top: number; bottom: number },
  u: number,
  link: boolean,
) => screen - insets.top - Math.max(insets.bottom, FOOT_MIN) - (GAP + DOCK + (link ? LINK : 0)) * u

/** What a done screen gives up to fit: first the room above the sheep, then its size, then empty sky in the strip. */
export type Less = { above: number; sheep: number; strip: number }
export function squeeze(body: number, words: number): Less {
  let over = Math.max(0, STILL + words - body)
  const take = (most: number) => {
    const n = Math.min(most, over)
    over -= n
    return n
  }
  return { above: take(34), sheep: take(33), strip: take(26) }
}
