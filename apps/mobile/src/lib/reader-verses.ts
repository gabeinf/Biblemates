/**
 * What the Study reader does with several verses, as pure rules: how a selection is named and shared, and the shape drawn
 * behind a verse (components/study/VerseMarks.tsx measures the text and draws it).
 */
import type { Verse } from './bible-text'

// ---- a selection: verse numbers, in order

export const toggleVerse = (sel: readonly number[], n: number): number[] =>
  sel.includes(n) ? sel.filter((v) => v !== n) : [...sel, n].sort((a, b) => a - b)

/** [16, 17, 18, 20] is [[16, 18], [20, 20]]. */
function stretches(sel: readonly number[]): [number, number][] {
  const out: [number, number][] = []
  for (const n of sel) {
    const last = out.at(-1)
    if (last && n === last[1] + 1) last[1] = n
    else out.push([n, n])
  }
  return out
}
const refOf = (chapter: string, parts: [number, number][]) =>
  `${chapter}:${parts.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(', ')}`

/** "John 3:16-18", or "3 verses" when they do not follow each other. */
export function selectionLabel(chapter: string, sel: readonly number[]) {
  const parts = stretches(sel)
  return parts.length > 1 ? `${sel.length} verses` : refOf(chapter, parts)
}

/** The text of the verses with their full reference: “…” John 3:16-17, 19 (KJV). */
export function shareText(chapter: string, verses: readonly Verse[], translation: string) {
  const parts = stretches(verses.map((v) => v.verse))
  const text = parts
    .map(([a, b]) =>
      verses
        .filter((v) => v.verse >= a && v.verse <= b)
        .map((v) => v.text)
        .join(' '),
    )
    .join(' … ')
  return `“${text}” ${refOf(chapter, parts)} (${translation.toUpperCase()})`
}

// ---- the text as it is drawn: number, hair space, words, space, and so on

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
export const sup = (n: number) => [...String(n)].map((d) => SUP[+d]).join('')
/** With a word joiner, so a number never stays behind at the end of a line. */
export const HAIR = '\u200A\u2060'
/** Stands for a verse this translation leaves out: its number stays. */
export const LEFT_OUT = '–'

/** Each verse as drawn, and its place in the whole text without the space after it. */
export function placeVerses(verses: readonly Verse[]) {
  let at = 0
  return verses.map((v) => {
    const lead = sup(v.verse),
      rest = `${HAIR}${v.text || LEFT_OUT} `
    const from = at
    at += lead.length + rest.length
    return { verse: v.verse, lead, rest, range: [from, at - 1] as Range }
  })
}

// ---- the shape behind a verse

/** A line of laid-out text, as `onTextLayout` gives it. The lines' texts joined are the whole text. */
export type Line = { text: string; y: number; height: number }
export type Row = { y: number; height: number }
/** Offsets into the whole text. */
export type Range = readonly [from: number, to: number]

/**
 * The lines a verse is on, and what stands before its start and its end on their lines: how wide that is, is where the verse
 * starts and ends. Null when the lines are not (or not yet) those of this text.
 */
export function findVerse(lines: readonly Line[], [from, to]: Range) {
  const rows: Row[] = []
  let at = 0
  let before: Range = [0, 0]
  let upTo: Range = [0, 0]
  for (const l of lines) {
    const end = at + l.text.length
    if (from < end && to > at) {
      if (!rows.length) before = [at, from]
      rows.push({ y: l.y, height: l.height })
      upTo = [at, to]
    }
    at = end
  }
  return rows.length && to <= at ? { rows, before, upTo } : null
}

/** Room around the text, and how round the corners are, in points. */
const AIR = 2
const RADIUS = 6
/** The line height already leaves 3 points over and under the letters. */
const TRIM = 1

export type Piece = {
  left: number
  top: number
  width: number
  height: number
  borderTopLeftRadius: number
  borderTopRightRadius: number
  borderBottomLeftRadius: number
  borderBottomRightRadius: number
}

/**
 * One shape over several lines: a box per line that touch but never overlap (the color may be see-through), round only where
 * no neighbor continues the edge. `left` is where the first line starts, `right` where the last one ends.
 */
export function shapeOf(rows: readonly Row[], left: number, right: number, width: number): Piece[] {
  const last = rows.length - 1
  const boxes = rows.map((r, i) => ({
    l: i === 0 ? left - AIR : -AIR,
    r: i === last ? right + AIR : width + AIR,
    t: r.y + (i === 0 ? TRIM : 0),
    b: i === last ? r.y + r.height - TRIM : rows[i + 1].y, // lines may be further apart than they are high
  }))
  return boxes.map((b, i) => {
    const round = (next: (typeof boxes)[number] | undefined, x: number) =>
      next && next.l <= x && x <= next.r ? 0 : RADIUS
    const over = boxes[i - 1],
      under = boxes[i + 1]
    return {
      left: b.l,
      top: b.t,
      width: b.r - b.l,
      height: b.b - b.t,
      borderTopLeftRadius: round(over, b.l),
      borderTopRightRadius: round(over, b.r),
      borderBottomLeftRadius: round(under, b.l),
      borderBottomRightRadius: round(under, b.r),
    }
  })
}
