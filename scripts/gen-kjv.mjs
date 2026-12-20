// One-off: downloads the public-domain KJV and writes one compact file per book to apps/mobile/src/data/kjv/<ID>.json
// (an array of chapters, each an array of verse strings). Run: `node scripts/gen-kjv.mjs`. Output is committed; the app never fetches.
import { mkdirSync, writeFileSync } from 'node:fs'

const BASE = 'https://raw.githubusercontent.com/aruljohn/Bible-kjv/master'
const IDS =
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(
    ' ',
  )
const out = new URL('../apps/mobile/src/data/kjv/', import.meta.url)
mkdirSync(out, { recursive: true })

const names = await (await fetch(`${BASE}/Books.json`)).json()
if (names.length !== IDS.length)
  throw new Error(`expected ${IDS.length} books, got ${names.length}`)
for (const [i, name] of names.entries()) {
  const res = await fetch(`${BASE}/${encodeURIComponent(name.replace(/ /g, ''))}.json`)
  if (!res.ok) throw new Error(`${name}: ${res.status}`)
  const book = await res.json()
  const chapters = book.chapters.map((c) =>
    c.verses.map((v) => v.text.replace(/^#\s*/, '').replace(/\s+/g, ' ').trim()),
  )
  writeFileSync(new URL(`${IDS[i]}.json`, out), JSON.stringify(chapters))
  console.log(IDS[i], name, chapters.length)
}
