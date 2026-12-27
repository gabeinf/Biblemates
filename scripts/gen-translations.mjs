// One-off: downloads the public-domain World English Bible (Protestant canon) and American Standard Version from eBible.org and
// writes one compact file per book to apps/mobile/src/data/{web,asv}/<ID>.json, in the shape and verse numbers of data/kjv.
// Run: `node scripts/gen-translations.mjs` (needs `unzip`). Output is committed; the app never fetches.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const DATA = new URL('../apps/mobile/src/data/', import.meta.url)
const SOURCES = { web: 'engwebp', asv: 'eng-asv' }
/** eBible's verse-per-line files name eleven books their own way. */
const NAMES = {
  SOL: 'SNG',
  EZE: 'EZK',
  JOE: 'JOL',
  NAH: 'NAM',
  MAR: 'MRK',
  JOH: 'JHN',
  PHI: 'PHP',
  JAM: 'JAS',
  '1JO': '1JN',
  '2JO': '2JN',
  '3JO': '3JN',
}
const tmp = mkdtempSync(join(tmpdir(), 'bibles-'))

async function unzipped(name, file) {
  const res = await fetch(`https://ebible.org/Scriptures/${name}.zip`)
  if (!res.ok) throw new Error(`${name}: ${res.status}`)
  const zip = join(tmp, `${name}.zip`)
  writeFileSync(zip, Buffer.from(await res.arrayBuffer()))
  return execFileSync('unzip', ['-p', zip, file], { maxBuffer: 1 << 26 }).toString('utf8')
}
const tidy = (s) =>
  s
    .replace(/[[\]]/g, '') // the ASV's marks for words the translators supplied
    .replace(/æ/g, 'ae') // spelled as in our KJV, so a search finds it
    .replace(/Æ/g, 'Ae')
    .replace(/\s+/g, ' ')
    .trim()

for (const [id, source] of Object.entries(SOURCES)) {
  const kjv = (book) => JSON.parse(readFileSync(new URL(`kjv/${book}.json`, DATA), 'utf8'))
  const text = {}
  for (const line of (await unzipped(`${source}_vpl`, `${source}_vpl.txt`)).split('\n')) {
    const m = line.match(/^(\S+) (\d+):(\d+)\s?(.*)$/)
    if (m) text[`${NAMES[m[1]] ?? m[1]} ${m[2]}:${m[3]}`] = tidy(m[4])
    else if (line.trim()) throw new Error(`${id}: ${line}`)
  }
  // The verse file runs a psalm's title into its first verse; our KJV has no titles.
  let psalm = 0 // 0 once its first verse has begun
  for (const line of (await unzipped(`${source}_usfm`, '*PSA*.usfm')).split('\n')) {
    const c = line.match(/^\\c (\d+)/)
    if (c) psalm = Number(c[1])
    else if (line.startsWith('\\v ')) psalm = 0
    const d = psalm && line.match(/^\\d (.+)/)
    if (!d) continue
    const title = tidy(
      d[1]
        .replace(/\\f .*?\\f\*/g, '')
        .replace(/\\\+?w ([^|\\]*)(\|[^\\]*)?\\\+?w\*/g, '$1')
        .replace(/\\\+?add\*? ?/g, ' ')
        .replace(/ ,/g, ','),
    )
    const first = `PSA ${psalm}:1`
    if (text[first].startsWith(title)) text[first] = text[first].slice(title.length).trim()
    else throw new Error(`${id} Psalm ${psalm}: ${title} / ${text[first]}`)
  }
  // The WEB prints the closing words of Romans after chapter 14; the KJV numbers them 16:25-27.
  for (const n of [24, 25, 26])
    if (text[`ROM 14:${n}`]) {
      text[`ROM 16:${n + 1}`] = text[`ROM 14:${n}`]
      delete text[`ROM 14:${n}`]
    }

  mkdirSync(new URL(`${id}/`, DATA), { recursive: true })
  const books = readdirSync(new URL('kjv/', DATA)).map((f) => f.slice(0, -5))
  const missing = []
  for (const book of books) {
    const chapters = kjv(book).map((verses, c) =>
      verses.map((_, v) => {
        const key = `${book} ${c + 1}:${v + 1}`
        const verse = text[key] ?? ''
        delete text[key]
        if (!verse) missing.push(key)
        return verse
      }),
    )
    writeFileSync(new URL(`${id}/${book}.json`, DATA), JSON.stringify(chapters))
  }
  // Metro needs every path written out. Each file is read on its first use.
  writeFileSync(
    new URL(`${id}/index.ts`, DATA),
    `// Written by scripts/gen-translations.mjs.\nexport const ${id.toUpperCase()}: Record<string, () => string[][]> = {\n${books
      .map((b) => `  ${/^\d/.test(b) ? `'${b}'` : b}: () => require('./${b}.json'),\n`)
      .join('')}}\n`,
  )
  const extra = Object.entries(text).filter(([, t]) => t)
  if (extra.length) throw new Error(`${id} has verses the KJV has not: ${extra}`)
  console.log(id, books.length, 'books; not in this translation:', missing.join(', '))
}
