import { describe, expect, it } from '@jest/globals'
import { circleQuestTarget, friendOptions } from './session-friends'

const m = (user_id: string, display_name: string | null) => ({ user_id, profile: { display_name } })
const req = (
  user_id: string,
  body: string,
  created_at: string,
  answered_at: string | null = null,
) => ({ user_id, body, created_at, answered_at })

describe('friend options', () => {
  const members = [
    m('me', 'Ruth Miller'),
    m('a', 'Rachel Stone'),
    m('b', 'Gideon Park'),
    m('c', null),
  ]

  it('lists the other members by first name, those with an open request first, with the request as the hint', () => {
    const opts = friendOptions({
      members,
      me: 'me',
      prayers: [
        req('b', 'Starting a new job', '2026-12-18'),
        req('b', 'Older', '2026-12-01'),
        req('a', 'Done', '2026-12-10', '2026-12-11'),
      ],
    })
    expect(opts).toEqual([
      { label: 'Gideon', id: 'b', sub: 'Starting a new job' },
      { label: 'Rachel', id: 'a', sub: undefined },
      { label: 'A friend', id: 'c', sub: undefined },
    ])
  })

  it('two friends with one name can be told apart, as on the Circle', () => {
    const twins = [
      m('me', 'Ruth'),
      m('a', 'Sam Lee'),
      m('b', 'Sam Ortiz'),
      m('c', 'Ben'),
      m('d', 'Ben'),
    ]
    expect(
      friendOptions({ members: twins, me: 'me', prayers: [] }).map(
        (o) => typeof o === 'object' && o.label,
      ),
    ).toEqual(['Sam L.', 'Sam O.', 'Ben', 'Ben 2'])
  })

  it('shortens a long request and offers at most four friends', () => {
    const many = [m('me', 'Me'), ...'abcdef'.split('').map((id) => m(id, `Friend ${id}`))]
    const opts = friendOptions({
      members: many,
      me: 'me',
      prayers: [req('a', 'x'.repeat(80), '2026-12-18')],
    })
    expect(opts).toHaveLength(4)
    expect((opts[0] as { sub: string }).sub).toHaveLength(30)
  })

  it('falls back to "Someone I care about" when you are alone in the circle', () => {
    const src = { members: [m('me', 'Ruth')], me: 'me', prayers: [] }
    expect(friendOptions(src)).toEqual([{ label: 'Someone I care about' }])
    expect(circleQuestTarget(src)).toBeNull()
  })

  it('picks the Circle quest’s friend: the one with an open request, else the first other member', () => {
    expect(
      circleQuestTarget({ members, me: 'me', prayers: [req('b', 'Exam', '2026-12-18')] }),
    ).toEqual({ who: 'Gideon', whoId: 'b' })
    expect(circleQuestTarget({ members, me: 'me', prayers: [] })).toEqual({
      who: 'Rachel',
      whoId: 'a',
    })
  })
})
