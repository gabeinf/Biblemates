import { describe, expect, it } from '@jest/globals'
import { BLANKS, BLANK_TEXT, VERSE_LINES, blanksDone, pickWord, startBlanks } from './onboarding-lesson'
import { clearWelcome, getWelcome, setWelcome } from './welcome-store'

describe('lesson blanks', () => {
  it('starts on the first blank', () => {
    expect(startBlanks()).toEqual({ now: 0 })
    expect(blanksDone(startBlanks())).toBe(false)
  })

  it('a wrong word keeps the blank and makes the sheep sad', () => {
    const r = pickWord(startBlanks(), 'feared')
    expect(r).toMatchObject({ result: 'wrong', state: { now: 0 }, mood: 'sad' })
  })

  it('the right word moves to the second blank and the sheep celebrates', () => {
    const r = pickWord(startBlanks(), 'loved')
    expect(r).toMatchObject({ result: 'right', state: { now: 1 }, mood: 'celebrate', done: false })
  })

  it('the second blank is asked from its own words: the first answer is wrong there', () => {
    const second = { now: 1 }
    expect(pickWord(second, 'loved').result).toBe('wrong')
    expect(pickWord(second, 'hideth').result).toBe('wrong')
  })

  it('both blanks right finishes the exercise, and later taps are ignored', () => {
    const one = pickWord(startBlanks(), 'loved')
    const two = pickWord(one.state, 'believeth')
    expect(two).toMatchObject({ result: 'right', state: { now: 2 }, done: true })
    expect(blanksDone(two.state)).toBe(true)
    expect(pickWord(two.state, 'loved').result).toBe('ignored')
  })

  it('every blank offers its answer among three words, and the sentence has a gap for each', () => {
    for (const b of BLANKS) {
      expect(b.opts).toHaveLength(3)
      expect(b.opts).toContain(b.ok)
    }
    expect(BLANK_TEXT).toHaveLength(BLANKS.length + 1)
  })

  it('the verse is John 3:16 in five lines', () => {
    expect(VERSE_LINES.join(' ')).toBe(
      'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
    )
  })
})

describe('welcome store', () => {
  it('holds the name until it is cleared', () => {
    setWelcome('Ana')
    expect(getWelcome()).toEqual({ name: 'Ana' })
    clearWelcome()
    expect(getWelcome()).toBeNull()
  })
})
