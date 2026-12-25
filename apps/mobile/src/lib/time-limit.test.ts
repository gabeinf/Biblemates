import { describe, expect, it } from '@jest/globals'
import { errorText, NO_ANSWER, retryQuick } from './time-limit'

describe('retryQuick', () => {
  it('tries a blip twice more, and a server that kept silent not at all', () => {
    const blip = new Error('TypeError: Failed to fetch')
    expect([0, 1, 2].map((n) => retryQuick(n, blip))).toEqual([true, true, false])
    expect(retryQuick(0, new Error(`Error: ${NO_ANSWER}`))).toBe(false)
    expect(retryQuick(0, { message: `Error: ${NO_ANSWER}` })).toBe(false) // as the data library gives it
  })
})

describe('errorText', () => {
  it.each([
    ['TypeError: Network request failed', 'No connection. Check it and try again.'], // iOS and Android
    ['TypeError: Failed to fetch', 'No connection. Check it and try again.'], // Chrome
    [`Error: ${NO_ANSWER}`, NO_ANSWER],
    ['You are already in a circle', 'You are already in a circle'], // what the server says stays
  ])('%s', (raw, said) => expect(errorText(new Error(raw))).toBe(said))
})
