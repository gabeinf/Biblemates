import { describe, expect, it } from '@jest/globals'
import { getChapterText } from './bible-text'
import {
  findVerse,
  HAIR,
  placeVerses,
  selectionLabel,
  shapeOf,
  shareText,
  toggleVerse,
} from './reader-verses'

describe('several verses', () => {
  it('a tap adds or removes, in the order of the chapter', () => {
    expect([18, 16, 17].reduce(toggleVerse, [] as number[])).toEqual([16, 17, 18])
    expect(toggleVerse([16, 17, 18], 17)).toEqual([16, 18])
  })

  it('are named by their range, or counted when they do not follow each other', () => {
    expect(selectionLabel('John 3', [16])).toBe('John 3:16')
    expect(selectionLabel('John 3', [16, 17, 18])).toBe('John 3:16-18')
    expect(selectionLabel('John 3', [1, 16, 17])).toBe('3 verses')
  })

  it('are shared with their full reference and translation', () => {
    const v = (n: number) => ({ verse: n, text: `Verse ${n}.` })
    expect(shareText('John 3', [v(16)], 'web')).toBe('“Verse 16.” John 3:16 (WEB)')
    expect(shareText('John 3', [v(16), v(17), v(19)], 'kjv')).toBe(
      '“Verse 16. Verse 17. … Verse 19.” John 3:16-17, 19 (KJV)',
    )
  })
})

describe('where a verse is', () => {
  const verses = [
    { verse: 1, text: 'One two' },
    { verse: 2, text: '' },
    { verse: 3, text: 'three four' },
  ]
  const placed = placeVerses(verses)
  const whole = placed.map((p) => p.lead + p.rest).join('')
  /** The text broken after `at` characters each, 20 points a line. */
  const lines = (...at: number[]) =>
    [0, ...at].map((from, i) => ({ text: whole.slice(from, at[i]), y: i * 20, height: 20 }))

  it('places every verse without the space after it, also one the translation leaves out', () => {
    const at = placed.map(({ range: [a, b] }) => whole.slice(a, b))
    expect(at).toEqual([`¹${HAIR}One two`, `²${HAIR}–`, `³${HAIR}three four`])
  })

  it('finds its lines and what stands before its two ends', () => {
    const [from, to] = placed[2].range
    const ls = lines(from + 9) // broken after "³ three "
    expect(findVerse(ls, placed[0].range)).toEqual({
      rows: [{ y: 0, height: 20 }],
      before: [0, 0],
      upTo: [0, 10],
    })
    expect(findVerse(ls, placed[2].range)).toEqual({
      rows: [
        { y: 0, height: 20 },
        { y: 20, height: 20 },
      ],
      before: [0, from],
      upTo: [from + 9, to],
    })
  })

  it('knows nothing from lines that end before the verse does', () => {
    expect(findVerse(lines(5).slice(0, 1), placed[2].range)).toBeNull()
    expect(findVerse([], placed[0].range)).toBeNull()
  })
})

describe('the shape', () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ y: i * 20, height: 20 }))
  const corners = (p: ReturnType<typeof shapeOf>[number]) => [
    p.borderTopLeftRadius,
    p.borderTopRightRadius,
    p.borderBottomRightRadius,
    p.borderBottomLeftRadius,
  ]

  it('on one line is round all over, with 2 points of air at its sides', () => {
    const [p] = shapeOf(rows(1), 30, 90, 300)
    expect(p).toMatchObject({ left: 28, width: 64, top: 1, height: 18 })
    expect(corners(p)).toEqual([6, 6, 6, 6])
  })

  it('over several lines is one: the boxes touch, never overlap, and only its outside is round', () => {
    const p = shapeOf(rows(3), 100, 150, 300)
    expect(p.map((b) => [b.top, b.top + b.height])).toEqual([
      [1, 20],
      [20, 40],
      [40, 59],
    ])
    expect(p.map((b) => [b.left, b.left + b.width])).toEqual([
      [98, 302],
      [-2, 302],
      [-2, 152],
    ])
    expect(p.map(corners)).toEqual([
      [6, 6, 0, 0],
      [6, 0, 6, 0],
      [0, 0, 6, 6],
    ])
  })

  it('has no seam where lines are further apart than they are high', () => {
    const p = shapeOf(
      [
        { y: 0, height: 20 },
        { y: 21.5, height: 20 },
      ],
      0,
      90,
      300,
    )
    expect(p[0].top + p[0].height).toBe(p[1].top)
  })

  it('in two parts that do not meet is round all over in both', () => {
    expect(shapeOf(rows(2), 200, 100, 300).map(corners)).toEqual([
      [6, 6, 6, 6],
      [6, 6, 6, 6],
    ])
  })

  it('never reaches the next verse: Psalm 119, two verses on one line', () => {
    const placed = placeVerses(getChapterText('PSA', 119))
    expect(placed).toHaveLength(176)
    // between the end of one and the start of the next there is exactly the space
    for (let i = 1; i < placed.length; i++)
      expect(placed[i].range[0]).toBe(placed[i - 1].range[1] + 1)
  })
})
