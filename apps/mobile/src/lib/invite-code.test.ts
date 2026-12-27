import { describe, expect, it } from '@jest/globals'
import { CIRCLE_CLOSED, CIRCLE_FULL, CODE_REPLACED, extractInviteCode, hasNonHex, isInviteCode, MAX_CIRCLE, sanitizeCode } from './invite-code'

describe('sanitizeCode', () => {
  it('uppercases, drops other characters and caps at 12', () => {
    expect(sanitizeCode('ab12')).toBe('AB12')
    expect(sanitizeCode('ab-12 cd')).toBe('AB12CD')
    expect(sanitizeCode('ab12cd99ef0123456')).toBe('AB12CD99EF01')
  })
})

describe('extractInviteCode', () => {
  it('keeps a typed or pasted bare code', () => {
    expect(extractInviteCode(' f3a9c1 ')).toBe('F3A9C1')
  })

  it('pulls the code from an invite link', () => {
    expect(extractInviteCode('biblemates://onboarding/join?code=f3a9c1')).toBe('F3A9C1')
    expect(extractInviteCode('https://example.com/onboarding/join?ref=x&code=AB12CD')).toBe(
      'AB12CD',
    )
  })

  it('keeps a new 10-character code from a bare entry, link or message', () => {
    expect(extractInviteCode('f3a9c1b2d4')).toBe('F3A9C1B2D4')
    expect(extractInviteCode('biblemates://onboarding/join?code=f3a9c1b2d4')).toBe('F3A9C1B2D4')
    expect(extractInviteCode('Use invite code 7BC2E0A91F.')).toBe('7BC2E0A91F')
  })

  it('pulls the code from a shared message, not the first 6-letter word', () => {
    expect(
      extractInviteCode(
        'Join my Bible reading circle "Fridays" on Biblemates! Use invite code 7BC2E0.',
      ),
    ).toBe('7BC2E0')
  })

  it('finds a standalone uppercase code in a message', () => {
    expect(extractInviteCode('My code is 7BC2E0, see you Friday')).toBe('7BC2E0')
  })

  it('keeps non-hex letters so the field can flag them', () => {
    expect(sanitizeCode('ab12co')).toBe('AB12CO')
  })

  it('does not take an ordinary word after "code" for a code', () => {
    expect(extractInviteCode('invite code expires soon')).toBeNull()
  })

  it('finds nothing in a link or sentence without a valid code', () => {
    expect(extractInviteCode('x://join?code=ABCDEF0123456')).toBeNull()
    expect(extractInviteCode('hello there friends')).toBeNull()
  })

  it('stops at 12 when typing past the end', () => {
    expect(extractInviteCode('AB12CD7890123')).toBe('AB12CD789012')
  })
})

describe('isInviteCode', () => {
  it('accepts 6 to 12 uppercase hex characters (old and new codes)', () => {
    expect(isInviteCode('AB12CD')).toBe(true)
    expect(isInviteCode('AB12CD34EF')).toBe(true)
    expect(isInviteCode('AB12CD34EF567')).toBe(false)
    expect(isInviteCode('AB12C')).toBe(false)
    expect(isInviteCode('ab12cd')).toBe(false)
    expect(isInviteCode('ZZZZZZ')).toBe(false)
    expect(isInviteCode('AB12CO')).toBe(false)
  })
})

describe('hasNonHex', () => {
  it('flags letters past F', () => {
    expect(hasNonHex('AB1')).toBe(false)
    expect(hasNonHex('AB1G')).toBe(true)
  })
})

describe('the limit', () => {
  it('is the server’s, in the same words', () => {
    const sql: string = require('fs').readFileSync(
      '../../supabase/migrations/20261225170000_circle_limit.sql',
      'utf8',
    )
    expect(sql).toContain(`>= ${MAX_CIRCLE};`)
    expect(sql).toContain(`raise exception '${CIRCLE_FULL}'`)
  })
  it('and so are the closed circle and the replaced code', () => {
    const sql: string = require('fs').readFileSync(
      '../../supabase/migrations/20261227140000_circle_owner.sql',
      'utf8',
    )
    for (const words of [CIRCLE_FULL, CIRCLE_CLOSED, CODE_REPLACED])
      expect(sql).toContain(`raise exception '${words}'`)
  })
})
