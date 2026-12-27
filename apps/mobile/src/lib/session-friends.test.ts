import { describe, expect, it } from '@jest/globals'
import { circleQuestOf, friendOptions } from './session-friends'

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
    expect(circleQuestOf(src)).toBeNull()
  })

  it('the Circle quest is for another member with an open request, and gone without one', () => {
    const src = (...prayers: ReturnType<typeof req>[]) => ({ members, me: 'me', prayers })
    expect(circleQuestOf(src())).toBeNull()
    expect(circleQuestOf(src(req('me', 'Mine', '2026-12-18')))).toBeNull()
    expect(circleQuestOf(src(req('left', 'Someone who left', '2026-12-18')))).toBeNull()
    expect(circleQuestOf(src(req('b', 'Exam', '2026-12-18', '2026-12-19')))).toBeNull()
    const gideon = req('b', '  Exam on Friday\nand a long week', '2026-12-18')
    expect(circleQuestOf(src(gideon))).toEqual({
      who: 'Gideon',
      whoId: 'b',
      line: 'Exam on Friday',
    })
    // it stays with the same friend while their request is open
    const both = src(req('a', 'New job', '2026-12-19'), gideon)
    expect(circleQuestOf(both)?.who).toBe('Rachel')
    expect(circleQuestOf(both, 'b')?.who).toBe('Gideon')
    expect(circleQuestOf(both, 'c')?.who).toBe('Rachel')
  })
})
