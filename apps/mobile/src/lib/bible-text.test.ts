import { describe, expect, it } from '@jest/globals'
import { BOOKS } from '../constants/books'
import { getChapterText, searchVerses } from './bible-text'

describe('bundled KJV', () => {
  it('has every chapter of every book', () => {
    for (const b of BOOKS) {
      expect(getChapterText(b.id, b.chapters).length).toBeGreaterThan(0)
      expect(getChapterText(b.id, b.chapters + 1)).toEqual([])
    }
  })

  it('reads Psalm 23 the way the lab shows it', () => {
    const v = getChapterText('PSA', 23)
    expect(v).toHaveLength(6)
    expect(v[0]).toEqual({ verse: 1, text: 'The LORD is my shepherd; I shall not want.' })
    expect(v[5].text).toContain('dwell in the house of the LORD for ever')
  })

  it('has the usual verse counts (Genesis 1, John 3, Psalm 119)', () => {
    expect(getChapterText('GEN', 1)).toHaveLength(31)
    expect(getChapterText('JHN', 3)).toHaveLength(36)
    expect(getChapterText('PSA', 119)).toHaveLength(176)
  })

  it('knows no stray markers or blank verses', () => {
    for (const id of ['GEN', 'PSA', 'MAT', 'REV'])
      for (let c = 1; c <= BOOKS.find((b) => b.id === id)!.chapters; c++)
        for (const v of getChapterText(id, c)) {
          expect(v.text.length).toBeGreaterThan(0)
          expect(v.text.startsWith('#')).toBe(false)
        }
  })
})

describe('WEB and ASV', () => {
  const left: Record<string, string[]> = { web: [], asv: [] }
  for (const id of ['web', 'asv'] as const)
    it(`${id}: the same 66 books, chapters and verse numbers as the KJV`, () => {
      for (const b of BOOKS)
        for (let c = 1; c <= b.chapters + 1; c++) {
          const verses = getChapterText(b.id, c, id)
          expect([b.id, c, verses.length]).toEqual([b.id, c, getChapterText(b.id, c).length])
          for (const v of verses) if (!v.text) left[id].push(`${b.id} ${c}:${v.verse}`)
        }
      // what their translators leave out, and nothing else
      const both = ['LUK 17:36', 'ACT 8:37', 'ACT 15:34', 'ACT 24:7']
      expect(left[id].sort()).toEqual(
        (id === 'web'
          ? both
          : [
              ...both,
              ...['MAT 17:21', 'MAT 18:11', 'MAT 23:14', 'MRK 7:16', 'MRK 9:44', 'MRK 9:46'],
              ...['MRK 11:26', 'MRK 15:28', 'LUK 23:17', 'JHN 5:4', 'ACT 28:29', 'ROM 16:24'],
            ]
        ).sort(),
      )
    })

  it('are the texts they say they are, without psalm titles or editor’s marks', () => {
    const verse = (b: string, c: number, v: number, t: 'web' | 'asv') =>
      getChapterText(b, c, t)[v - 1].text
    expect(verse('PSA', 23, 1, 'web')).toBe('The LORD is my shepherd; I shall lack nothing.')
    expect(verse('PSA', 23, 1, 'asv')).toBe('Jehovah is my shepherd; I shall not want.')
    expect(verse('ROM', 16, 27, 'web')).toMatch(/^to the only wise God/)
    for (const t of ['web', 'asv'] as const)
      for (const b of BOOKS)
        for (let c = 1; c <= b.chapters; c++)
          for (const v of getChapterText(b.id, c, t))
            expect(v.text).not.toMatch(/[[\]\\|*]|^\s|\s$/)
  })

  it('are searched by their own words, whichever apostrophe is typed', () => {
    const first = (q: string) => searchVerses(q, 50, 'web')[0]
    expect(first('shepherd lack nothing')).toMatchObject({ bookId: 'PSA', chapter: 23, verse: 1 })
    expect(first("don't be afraid abram")).toMatchObject({ bookId: 'GEN', chapter: 15 })
    expect(first('don’t be afraid abram')).toMatchObject({ bookId: 'GEN', chapter: 15 })
    expect(searchVerses('shepherd lack nothing')).toEqual([])
  })
})

describe('verse search', () => {
  it('finds a verse by its words, whole words only', () => {
    const hits = searchVerses('shepherd shall not want')
    expect(hits[0]).toMatchObject({ bookId: 'PSA', chapter: 23, verse: 1 })
    expect(searchVerses('shep')).toEqual([]) // not a whole word
  })

  it('ignores case and caps the results', () => {
    expect(
      searchVerses('JESUS wept').some(
        (h) => h.bookId === 'JHN' && h.chapter === 11 && h.verse === 35,
      ),
    ).toBe(true)
    expect(searchVerses('the', 5)).toHaveLength(5)
  })

  it('returns nothing for an empty or symbol-only query', () => {
    expect(searchVerses('')).toEqual([])
    expect(searchVerses('!!')).toEqual([])
  })
})
