import { describe, expect, it, jest } from '@jest/globals'
import {
  addDays,
  checkMonth,
  draftSql,
  LESSON_KINDS,
  publishSql,
  swapSql,
  usesOf,
} from './content-month'
import { LESSON_KINDS as APP_KINDS } from './content'
import { validateScript, type StepType } from './session-scripts'

const { readFileSync } = jest.requireActual<{ readFileSync: (p: string, e: string) => string }>(
  'node:fs',
)
const text = (p: string) => readFileSync(`../../${p}`, 'utf8')
type Month = {
  days: Record<string, any>[]
  weeks: Record<string, any>[]
  season: Record<string, any>
  studies: Record<string, any>[]
  plans: Record<string, any>[]
  [k: string]: any
}
const example = (): Month => JSON.parse(text('docs/content-example.json'))
const art = ['coins', 'rich', 'bench', 'hat:straw']
const check = (m: unknown, others: unknown[] = []) =>
  checkMonth(m, { before: others.flatMap(usesOf), others, art })
const edited = (f: (m: Month) => void) => {
  const m = example()
  f(m)
  return check(m)
}

/** February 2027 with a day for each date, nothing twice. */
function february(): Month {
  const m = example()
  const day = m.days[0]
  const kinds = LESSON_KINDS.filter((k) => k !== 'Meet God')
  m.from = undefined
  m.days = Array.from({ length: 28 }, (_, i) => {
    const d = structuredClone(day)
    d.day = addDays('2027-02-01', i)
    d.kind = kinds[i % kinds.length]
    d.theme = `theme ${i % 4}`
    d.passage = `PRO.${(i % 31) + 1}`
    d.quests[1].title = `Read Proverbs ${(i % 31) + 1}`
    d.quests[0].title = `Lesson ${i}`
    d.quests[2].title = `Verse ${i}`
    d.scripts = [
      {
        ...day.scripts[0],
        steps: [
          { type: 'story', title: 'T', say: 'S', mood: 'happy', pages: [`A ${i}`, `B ${i}`] },
        ],
      },
      {
        ...day.scripts[1],
        steps: [
          { type: 'cards', title: 'T', say: 'S', mood: 'happy', cards: [`PSA.119.${i + 1}`] },
        ],
      },
    ]
    delete d.goals
    return d
  })
  m.weeks = [7, 14, 21, 28].map((n) => ({
    ...m.weeks[0],
    week: `2027-02-${String(n).padStart(2, '0')}`,
  }))
  return m
}

describe('content:check', () => {
  it('has nothing to say about the example, or a whole month', () => {
    expect(check(example())).toEqual([])
    expect(check(february())).toEqual([])
  })

  it('docs/content.md shows one of each new step, and every one is valid', () => {
    const blocks = [...text('docs/content.md').matchAll(/```json\n([\s\S]+?)```/g)].map((m) =>
      JSON.parse(m[1]),
    )
    const steps = blocks.find((b) => b[0]?.type === 'story') as { type: StepType }[]
    expect(steps.map((s) => s.type)).toEqual(
      'story letter still order match truth scale do write'.split(' '),
    )
    const script = { from: 'quests', quest: 'x', color: '#6C7BD9', bg: '#DDE1F8', done: ['A', 'B'] }
    for (const s of steps) expect(validateScript(s.type, { ...script, steps: [s] })).toEqual([])
  })

  it.each<[string, (m: Month) => void, string]>([
    ['a missing day', (m) => (m.from = '2027-02-27'), '2027-02-27: this day is missing'],
    ['a typo in a field', (m) => (m.days[0].pasage = 'x'), '2027-02-28: unknown field "pasage"'],
    ['a kind', (m) => (m.days[0].kind = 'Fun'), '2027-02-28: kind must be one of'],
    ['a chapter', (m) => (m.days[0].passage = 'PSA.151'), 'passage must be a chapter that exists'],
    ['a title of the reading', (m) => (m.days[0].quests[1].title = 'Read'), '"Read Psalm 131"'],
    ['a ref', (m) => (m.days[0].scripts[0].steps[1].ref = 'LAM.3.99'), 'step 2: still needs a ref'],
    [
      'a long line of Scripture',
      (m) => (m.days[0].scripts[0].steps[1].ref = 'LAM.3.22-26'),
      '200 at most',
    ],
    ['blanks', (m) => (m.days[0].scripts[1].steps[1].blanks = ['dog']), 'every blank must appear'],
    [
      'a long text',
      (m) => (m.days[0].scripts[0].steps[2].lines[1] = 'x'.repeat(141)),
      'step 3: lines has 141 characters, 140 at most',
    ],
    ['no lesson', (m) => m.days[0].scripts.shift(), 'the session for "question" is missing'],
    ['no time to write', (m) => m.days[0].scripts[0].steps.pop(), 'and a write after it'],
    ['a number', (m) => (m.days[0].goals.love.session.steps[0].note = 5), 'note must be text'],
    ['a goal', (m) => (m.days[0].goals.read = {}), 'goals: only pray and love, not "read"'],
    ['no week', (m) => (m.weeks = []), 'week 2027-02-28: this week is missing'],
    ['a week on a Monday', (m) => (m.weeks[0].week = '2027-03-01'), 'it must be a Sunday'],
    ['a target', (m) => (m.weeks[0].quests[0].target = 8), 'target must be 1 to 7'],
    ['a reward', (m) => (m.season.rewards[0] = { gold: 1 }), 'season: stop 1: {"gold":1}'],
    ['a short season', (m) => (m.season.ends = '2027-03-03T05:00:00Z'), '5 stops need 5 days'],
    [
      'a study day',
      (m) => (m.studies[0].days[0].passage = 'RUT.9'),
      'study staying: day 1: passage',
    ],
    [
      'a plan day',
      (m) => (m.plans[0].days[1] = 'RUT.1'),
      'plan ruth-4: day 2: RUT.1 is there twice',
    ],
  ])('names %s', (_, change, words) => {
    expect(edited(change).join('\n')).toContain(words)
  })

  it('finds what is there twice: in the month, and in an older one', () => {
    const m = february()
    const [a, b] = [m.days[0], m.days[9]]
    b.passage = a.passage
    b.quests[1].title = a.quests[1].title
    b.quests[0].title = 'lesson 0!'
    b.scripts[1].steps[0].cards = ['PSA.119.1-2']
    const said = check(m).join('\n')
    expect(said).toContain('2027-02-10: passage "PRO.1" is in 2027-02-01 already')
    expect(said).toContain('title "lesson 0" is in 2027-02-01, quest question already')
    expect(said).toContain('verse "PSA.119.1" is in 2027-02-01, session verse, step 1 already')
    const again = check(example(), [example()]).join('\n')
    for (const what of ['passage', 'verse', 'question', 'title', 'letter line', 'study reading'])
      expect(again).toContain(`${what} "`)
  })

  it('wants other kinds and themes around each day, over the edge of a month too', () => {
    const m = february()
    m.days[5].kind = m.days[4].kind
    m.days[8].theme = m.days[9].theme = m.days[10].theme = 'rest'
    for (const i of [13, 15, 17, 19]) m.days[i].kind = 'Word'
    for (const i of [14, 16, 18]) m.days[i].kind = 'Story'
    const said = check(m)
    expect(said).toContain(`2027-02-06: ${m.days[4].kind} two days in a row`)
    expect(said).toContain('2027-02-11: theme "rest" more than twice in 7 days')
    expect(said.join('\n')).toContain('week of 2027-02-14: 2 lesson kinds')
    const march = { days: [{ day: '2027-03-01', kind: 'Meet God', theme: 'x' }] }
    expect(check(example(), [march])).toEqual(['2027-03-01: Meet God two days in a row'])
  })

  it('says what is wrong with a file that is no month at all, and does not fall over', () => {
    for (const junk of [null, [], 'x', {}, { month: 5, days: [null, {}], weeks: {}, season: 1 }])
      expect(check(junk).length).toBeGreaterThan(0)
  })

  it('has the kinds of the app and of the server', () => {
    expect(LESSON_KINDS).toEqual(APP_KINDS)
    const sql = text('supabase/migrations/20270102140000_lessons.sql')
    const kinds = /check \(kind in \((.+?)\)\)/.exec(sql)![1]
    expect(kinds).toBe(LESSON_KINDS.map((k) => `'${k}'`).join(', '))
  })
})

describe('content:sql', () => {
  it('saves drafts, never over what is published, and minds the quotes', () => {
    const m = example()
    m.studies[0].title = "God's House"
    const sql = draftSql(m)
    expect(sql).toContain("'God''s House'")
    expect(sql).not.toContain("'published'")
    expect(sql.match(/on conflict/g)!.length).toBe(sql.match(/where c\.status = 'draft'/g)!.length)
  })

  it('publishes only what is in the file, and swaps one day without touching its status', () => {
    const m = example()
    expect(publishSql(m).match(/^update/gm)).toHaveLength(5)
    expect(publishSql(m)).toContain("where day in ('2027-02-28') and status = 'draft'")
    const swap = swapSql(m, '2027-02-28')!
    expect(swap).toContain('on conflict (day) do update')
    expect(swap).not.toMatch(/status/)
    expect(swapSql(m, '2027-02-27')).toBeNull()
  })
})
