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
