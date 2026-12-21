import { describe, expect, it } from '@jest/globals'
import { allSent, inviteButtonLabel, inviteLink, inviteText, markSent } from './invites'

const friends = [
  { id: '1', name: 'Ruth' },
  { id: '2', name: 'Sam' },
]

describe('invite message', () => {
  it('names the circle and carries the code and the link', () => {
    const text = inviteText('The Sunday Crew', '4F9K2A7C')
    expect(text).toContain('The Sunday Crew')
    expect(text).toContain('4F9K2A7C')
    expect(text).toContain(inviteLink('4F9K2A7C'))
  })
})

describe('invites sent state', () => {
  it('turns Send into Sent one friend at a time, and the primary into Continue when all are sent', () => {
    let sent: ReadonlySet<string> = new Set()
    expect(inviteButtonLabel(friends, sent, false)).toBe('Send invites')
    sent = markSent(sent, '1')
    expect(allSent(friends, sent)).toBe(false)
    expect(inviteButtonLabel(friends, sent, false)).toBe('Send invites')
    sent = markSent(markSent(sent, '2'), '2') // twice changes nothing
    expect(sent.size).toBe(2)
    expect(allSent(friends, sent)).toBe(true)
    expect(inviteButtonLabel(friends, sent, false)).toBe('Continue')
  })

  it('with nobody picked the primary shares the link, then continues', () => {
    expect(inviteButtonLabel([], new Set(), false)).toBe('Share invite link')
    expect(inviteButtonLabel([], new Set(), true)).toBe('Continue')
  })
})
