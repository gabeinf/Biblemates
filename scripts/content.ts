// `pnpm content:check <file.json>`: every problem of a month in words. `pnpm content:sql <file.json> [--swap <day>]`: the SQL of
// a month without problems, next to the file: <name>.sql (drafts) and <name>.publish.sql, or <name>.swap-<day>.sql. docs/content.md
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import {
  checkMonth,
  draftSql,
  publishSql,
  swapSql,
  usesOf,
} from '../apps/mobile/src/lib/content-month'
import scripts from '../apps/mobile/src/data/sessions/scripts.json'

const root = resolve(__dirname, '..')
const text = (p: string) => readFileSync(join(root, p), 'utf8')
const [command, file, flag, day] = process.argv.slice(2)
if (!['check', 'sql'].includes(command) || !file || (flag && !(flag === '--swap' && day))) {
  console.error('pnpm content:check <file.json>\npnpm content:sql <file.json> [--swap 2027-02-11]')
  process.exit(2)
}
const path = resolve(process.env.INIT_CWD ?? '.', file)
const read = (p: string) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch (e) {
    console.error(`${p}: ${(e as Error).message}`)
    process.exit(1)
  }
}
const month = read(path)

// What players have had already: the app's own sets, the first studies, January (written as SQL), and the other months.
const DAILY =
  /\('([\d-]+)', '([\w.]+)',\n {4}'(\[[^']+\])',\n {4}'(\[[^']+\])',\n {4}(?:'([^']+)'|null)\)/g
const STUDY_DAY =
  /\((\d+), '((?:[^']|'')+)',\s*'(\w{3})',\s*(\d+),\s*(\d+),\s*(\d+),\s*\d+,\s*'((?:[^']|'')+)'\)/g
const unq = (s: string) => s.replace(/''/g, "'")
const january = text('supabase/content/2027-01.sql')
const studies = (sql: string, slug: string) => ({
  slug,
  days: [...sql.matchAll(STUDY_DAY)].map(([, , title, b, c, v, w, question]) => ({
    title: unq(title),
    passage: `${b}.${c}.${v}-${w}`,
    question: unq(question),
  })),
})
const app = {
  // lib/content.ts: the seven sets, as they were before this player-by-player choice
  days: [
    ...['LUK.2', 'PSA.23', 'PSA.46', 'PSA.1', 'PSA.100', 'PSA.8', 'PSA.84'].map((passage) => ({
      day: `the app (${passage})`,
      passage,
    })),
    {
      day: 'the app',
      quests: [{ kind: 'question', title: 'Answer one question' }],
      scripts: [
        ...Object.entries(scripts).map(([id, s]) => ({ ...s, quest: id })),
        { quest: 'q2', steps: [{ type: 'fill', ref: 'JHN.3.16' }] },
      ],
    },
  ],
  studies: [studies(text('supabase/seed.sql'), 'of the app')],
  plans: ['psalms-30', 'luke-24', 'proverbs-7', 'sermon-5'].map((id) => ({ id })),
}
const first = {
  days: [...january.matchAll(DAILY)].map(([, day, passage, quests, sessions, goals]) => ({
    day,
    passage,
    quests: JSON.parse(quests).filter((q: { kind: string }) => q.kind !== 'question'),
    scripts: JSON.parse(sessions),
    goals: goals ? JSON.parse(goals) : null,
  })),
  studies: [studies(january, 'new-beginnings')],
  season: { id: 'new-beginnings-2027', title: 'New Beginnings' },
}
const dir = join(root, 'supabase/content')
const others = readdirSync(dir)
  .filter((f) => f.endsWith('.json') && f !== basename(path))
  .map((f) => read(join(dir, f)))
  .filter((m) => m.month !== month?.month)
const art = [
  .../season_art\(\)[\s\S]+?array\[([\s\S]+?)\]/
    .exec(text('supabase/migrations/20261228150000_content_all.sql'))![1]
    .matchAll(/'([^']+)'/g),
].map((m) => m[1])

const problems = checkMonth(month, {
  before: [app, first, ...others].flatMap(usesOf),
  // January's rows have no kind or theme: they say nothing about the days around them
  others,
  art,
})
if (problems.length) {
  console.error(problems.join('\n'))
  console.error(
    `\n${basename(path)}: ${problems.length} problem${problems.length === 1 ? '' : 's'}`,
  )
  process.exit(1)
}
console.log(`${basename(path)}: no problems`)

if (command === 'sql') {
  const save = (end: string, sql: string) => {
    const to = path.replace(/(\.json)?$/, end)
    if (
      existsSync(to) &&
      !/pnpm content:sql|^-- (Publishes|[\d-]+ with)/.test(readFileSync(to, 'utf8'))
    ) {
      console.error(
        `${to} was written by hand: give the JSON file another name, like 2027-01b.json`,
      )
      process.exit(1)
    }
    writeFileSync(to, sql)
    console.log(`wrote ${to}`)
  }
  if (flag) {
    const sql = swapSql(month, day)
    if (!sql) {
      console.error(`${day} is not in ${basename(path)}`)
      process.exit(1)
    }
    save(`.swap-${day}.sql`, sql)
  } else {
    save('.sql', draftSql(month))
    save('.publish.sql', publishSql(month))
  }
}
