// Quests 1:1 audit (Round 3). Not part of `pnpm verify`: it only runs with QUESTS_AUDIT=before|after.
//   pnpm verify screenshots            # builds artifacts/web
//   QUESTS_AUDIT=after pnpm exec playwright test e2e/quests-audit.spec.ts
// For each reference state (screenshots 01, 04, 06, 07, 08) at 393 and 360 wide it seeds the quest store, renders
// the Quests tab, measures every element against docs/quests-reference (SPEC.md, quests.css, quests.template.html),
// and diffs the capture against the reference render. Output: artifacts/quests-audit/<phase>/.
import { test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { signIn, USER } from './support/signed-in'
import { emptyState, type DailyQuestId, type QuestState } from '../apps/mobile/src/lib/quests'

const PHASE = process.env.QUESTS_AUDIT
const OUT = join('artifacts', 'quests-audit', PHASE ?? 'none')
const REF = join('docs', 'quests-reference', 'screens')
const NOW = new Date(2026, 11, 18, 3, 48) // 20 hrs 11 min to midnight like the reference chip; the clock ticks, so start a minute early

const ALL: DailyQuestId[] = [
  'read-luke-2',
  'answer-question',
  'memorize-verse',
  'practice-gratitude',
  'circle-prayed',
]
const days = (n: number) =>
  Array.from({ length: n }, (_, i) => `2026-12-${String(10 + i).padStart(2, '0')}`)

const REQUEST = 'An exam on Friday'

type Spec = {
  name: string
  ref: string
  segment: 0 | 1 | 2
  state: Partial<QuestState>
  /** Crate statuses the reference shows, then the harvest line. */
  crates?: ('locked' | 'ready' | 'claimed')[]
  message?: string
  doneIds?: DailyQuestId[]
}
const SPECS: Spec[] = [
  {
    name: '01-daily',
    ref: '01-daily-initial-2of5-crate1-ready.png',
    segment: 0,
    state: { done: ['read-luke-2', 'answer-question'] },
    crates: ['ready', 'locked', 'locked'],
    message: '2 more quests to open the next crate',
    doneIds: ['read-luke-2', 'answer-question'],
  },
  {
    name: '04-daily',
    ref: '04-daily-4of5-circle-done-crate2-ready.png',
    segment: 0,
    state: { done: ['read-luke-2', 'answer-question', 'memorize-verse', 'circle-prayed'] },
    crates: ['ready', 'ready', 'locked'],
    message: '1 more quest to open the next crate',
    doneIds: ['read-luke-2', 'answer-question', 'memorize-verse', 'circle-prayed'],
  },
  {
    name: '06-daily',
    ref: '06-daily-all-claimed.png',
    segment: 0,
    state: { done: ALL, claimed: [0, 1, 2] },
    crates: ['claimed', 'claimed', 'claimed'],
    message: 'Every crate is yours today!',
    doneIds: ALL,
  },
  {
    name: '07-weekly',
    ref: '07-weekly.png',
    segment: 1,
    state: {
      done: ['read-luke-2', 'answer-question'],
      readDays: days(4),
      prayDays: days(2),
      fireNights: days(3),
    },
  },
  {
    name: '08-season',
    ref: '08-season.png',
    segment: 2,
    state: { done: ['read-luke-2'], seasonDays: days(6) },
  },
]

const hex = (h: string) => {
  const v = h.replace('#', '')
  const f = v.length === 3 ? v.replace(/./g, '$&$&') : v
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16))
  const a = f.length === 8 ? parseInt(f.slice(6, 8), 16) / 255 : 1
  return a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`
}

type Want = {
  id: string
  /** Position and size in reference px; omit w/h for auto-sized text. */
  x?: number
  y?: number
  w?: number
  h?: number
  bg?: string
  /** 'pill' = fully rounded. */
  radius?: number | 'pill'
  fs?: number
  color?: string
  text?: string
  strike?: boolean
  opacity?: number
  /** Font family name (Rubik weight). */
  ff?: string
  /** First svg inside: [width, height] in reference px. */
  svg?: [number, number]
  /** Hard shadow plate: [offset in reference px, color]. */
  plate?: [number, string]
  /** Element must not exist. */
  absent?: boolean
}

/** What the reference (quests.css + template + wire) says every element is, for one state. */
function wants(spec: Spec): Want[] {
  const out: Want[] = []
  const sub = [
    'Your flock grows with every quest.',
    'Slow and steady wins the pasture.',
    'A story you walk together.',
  ][spec.segment]
  const F = {
    500: 'Rubik_500Medium',
    600: 'Rubik_600SemiBold',
    700: 'Rubik_700Bold',
    800: 'Rubik_800ExtraBold_Italic',
  }
  const W = hex('#fff')
  out.push(
    { id: 'chip', x: 16, y: 20, h: 18, bg: hex('#000000b0'), radius: 'pill' },
    { id: 'chip-text', fs: 10, color: W, text: '20 hrs 11 min left', ff: F[700] },
    { id: 'title', x: 16, y: 50 },
    { id: 'title-text', x: 16, y: 50, fs: 27, color: W, text: 'QUESTS', ff: F[800] },
    { id: 'subtitle', x: 16, y: 92, fs: 10, color: W, text: sub, ff: F[600] },
    { id: 'seg', x: 12, y: 172, w: 275, h: 30, bg: hex('#ffffff8c'), radius: 'pill' },
    { id: 'sheep-friend', x: 96, y: 100, w: 84, h: 82 },
    { id: 'sheep-main', x: 176, y: 70, w: 112, h: 110 },
  )
  // Segmented buttons: 3 equal flex children inside 3px padding with 3px gaps. Active = white, #2F5C36, 2px plate.
  const bw = (275 - 6 - 6) / 3
  ;['Daily', 'Weekly', 'Season'].forEach((name, i) => {
    const on = i === spec.segment
    out.push({
      id: `seg-${i}`,
      x: 15 + i * (bw + 3),
      y: 175,
      w: bw,
      h: 24,
      radius: 'pill',
      bg: on ? W : 'rgba(0, 0, 0, 0)',
      color: hex(on ? '#2F5C36' : '#4C6B50'),
      fs: 11,
      ff: F[600],
      text: name,
    })
  })
  // no server seasons here: nothing to collect, so no dot
  out.push({ id: 'season-dot', absent: true })
  const glyph = (icon: string): [number, number] =>
    icon === 'book' ? [26, 26] : icon === 'flame' ? [22, 22] : [27, 27]

  if (spec.segment === 0) {
    const done = new Set(spec.doneIds)
    const n = done.size
    out.push(
      { id: 'hero', x: 12, y: 210, w: 275, h: 74, bg: W, radius: 13 },
      { id: 'hero-basket', x: 21, y: 222, w: 52, h: 50, svg: [52, 50] },
      {
        id: 'hero-title',
        x: 84,
        y: 218,
        fs: 11.5,
        color: hex('#3D3D3D'),
        text: 'Today’s Harvest',
        ff: F[700],
      },
      {
        id: 'hero-message',
        x: 84,
        y: 234,
        fs: 9,
        color: hex('#7A7A7A'),
        text: spec.message,
        ff: F[500],
      },
      { id: 'hero-bar', x: 84, y: 267, w: 189, h: 8, bg: hex('#E8EFE0'), radius: 9 },
      { id: 'hero-fill', x: 84, y: 267, w: (189 * n) / 5, h: 8 },
    )
    ;[0.4, 0.8, 1].forEach((f, i) => {
      const status = spec.crates![i]
      const cx = 84 + 189 * f - 13
      out.push(
        { id: `crate-${i}`, x: cx, y: 246, w: 26, h: 26, opacity: status === 'locked' ? 0.55 : 1 },
        {
          id: `crate-${i}-face`,
          w: 26,
          h: 26,
          radius: 9,
          // The reference code says 24x22, but its PNGs draw the crate ~15% larger (brown area 20.0u wide in the PNG).
          svg: [27.6, 25.3],
          bg: hex(status === 'locked' ? '#F1F1F1' : status === 'ready' ? '#FFE9A8' : '#E5F2CE'),
        },
        {
          id: `crate-${i}-label`,
          fs: 7.5,
          color: hex('#8A8A8A'),
          text: '+1',
          ff: F[700],
        },
      )
      if (status === 'ready')
        out.push({ id: `crate-${i}-ring`, x: cx - 2, y: 244, w: 30, h: 30, radius: 11 })
      else out.push({ id: `crate-${i}-ring`, absent: true })
    })
    const quests = [
      ['read-luke-2', 'Read Luke 2', '#FFE4B0', 'book'],
      ['answer-question', 'Answer one question', '#D8EAFB', 'spark'],
      ['memorize-verse', 'Memorize a verse', '#6C7BD9', 'spark'],
      ['practice-gratitude', 'Practice gratitude', '#A9D4F5', 'pray'],
    ] as const
    quests.forEach(([id, title, tile, icon], i) => {
      const x = [12, 151][i % 2]
      const y = [290, 396][Math.floor(i / 2)]
      const d = done.has(id)
      out.push(
        {
          id: `card-${id}`,
          x,
          y,
          w: 136,
          h: 100,
          bg: hex(d ? '#E5F2CE' : '#fff'),
          radius: 14,
          plate: [2, hex('#00000012')],
        },
        {
          id: `card-${id}-tile`,
          x: x + 10,
          y: y + 10,
          w: 32,
          h: 32,
          radius: 11,
          bg: d ? 'rgba(0, 0, 0, 0)' : hex(tile),
          svg: d ? [42, 42] : glyph(icon),
        },
        { id: `card-${id}-reward`, fs: 10, color: hex('#777'), text: '1', ff: F[600] },
        {
          id: `card-${id}-title`,
          x: x + 10,
          y: y + 48,
          fs: 11,
          color: hex(d ? '#5DAE48' : '#3D3D3D'),
          text: title,
          strike: d,
          ff: F[600],
        },
      )
      // The pill is the session bar now: "N steps" (or "Done" once finished); a finished card has no arrow.
      const STEPS: Record<string, number> = {
        'read-luke-2': 2,
        'answer-question': 2,
        'memorize-verse': 3,
        'practice-gratitude': 2,
      }
      if (d)
        out.push(
          { id: `card-${id}-pill`, x: x + 10, y: y + 75, w: 78, h: 14, radius: 9, text: 'Done' },
          { id: `card-${id}-button`, absent: true },
        )
      else
        out.push(
          {
            id: `card-${id}-pill`,
            x: x + 10,
            y: y + 75,
            w: 78,
            h: 14,
            bg: hex('#EFEFEF'),
            radius: 9,
            text: `${STEPS[id]} steps`,
          },
          {
            id: `card-${id}-button`,
            x: x + 94,
            y: y + 67,
            w: 34,
            h: 26,
            bg: hex('#F1F1F1'),
            radius: 10,
            plate: [3, hex('#DADADA')],
            svg: [19, 19],
          },
        )
    })
    const cd = done.has('circle-prayed')
    out.push(
      {
        id: 'card-circle',
        x: 12,
        y: 502,
        w: 275,
        h: 52,
        bg: hex(cd ? '#E5F2CE' : '#FFF3D6'),
        radius: 14,
        plate: [2, hex('#00000012')],
      },
      {
        id: 'card-circle-tile',
        x: 22,
        y: 512,
        w: 32,
        h: 32,
        radius: 11,
        bg: hex('#F6C443'),
        svg: [22, 22],
      },
      {
        id: 'card-circle-title',
        x: 64,
        y: 511,
        fs: 11,
        color: hex(cd ? '#5DAE48' : '#3D3D3D'),
        text: 'Pray for Caleb',
        strike: cd,
        ff: F[600],
      },
      {
        id: 'card-circle-subtitle',
        x: 64,
        fs: 8.5,
        color: hex('#8A8A8A'),
        text: REQUEST,
        ff: F[500],
      },
    )
    if (cd) out.push({ id: 'card-circle-button', absent: true })
    else
      out.push({
        id: 'card-circle-button',
        x: 234,
        y: 514,
        w: 44,
        h: 28,
        bg: hex('#F1F1F1'),
        radius: 10,
        plate: [3, hex('#DADADA')],
        text: 'Circle',
        fs: 10,
        ff: F[600],
      })
  }
  if (spec.segment === 1) {
    const rows = [
      ['read-word', 'Read the Word 5 days', 80, '#FFE4B0', '1', 'book'],
      ['pray', 'Pray 3 times', 66, '#A9D4F5', '5', 'pray'],
      ['circle-fire', 'Light the Circle fire 5 nights', 60, '#F6C443', '5', 'flame'],
    ] as const
    rows.forEach(([id, title, pct, tile, seeds, icon], i) => {
      const y = 212 + i * 76
      out.push(
        {
          id: `weekly-${id}`,
          x: 12,
          y,
          w: 275,
          h: 68,
          bg: W,
          radius: 14,
          plate: [2, hex('#00000012')],
        },
        {
          id: `weekly-${id}-tile`,
          x: 22,
          y: y + 18,
          w: 32,
          h: 32,
          radius: 11,
          bg: hex(tile),
          svg: glyph(icon),
        },
        {
          id: `weekly-${id}-title`,
          x: 64,
          y: y + 9,
          fs: 11,
          color: hex('#3D3D3D'),
          text: title,
          ff: F[600],
        },
        { id: `weekly-${id}-bar`, x: 64, y: y + 48, w: 159, h: 10, bg: hex('#EFEFEF'), radius: 9 },
        {
          id: `weekly-${id}-fill`,
          x: 64,
          y: y + 48,
          w: (159 * pct) / 100,
          h: 10,
          bg: hex('#8BC96B'),
        },
        {
          id: `weekly-${id}-reward`,
          x: 226,
          y: y + (id === 'read-word' ? 12 : 20), // its crop is named below
          w: 52,
          h: 28,
          bg: hex('#F1F1F1'),
          radius: 10,
          plate: [3, hex('#DADADA')],
          text: seeds,
          fs: 10,
          ff: F[600],
        },
      )
    })
    out.push({
      id: 'weekly-footer',
      x: 12,
      y: 446,
      fs: 9.5,
      color: hex('#5A7A5E'),
      text: 'Weekly quests reset on Sunday evening',
      ff: F[600],
    })
  }
  if (spec.segment === 2) {
    out.push(
      {
        id: 'season-card',
        x: 12,
        y: 212,
        w: 275,
        h: 78, // the reference's "View Event" button is gone: the road is the event
        bg: hex('#3B4A93'),
        radius: 14,
        plate: [2, hex('#00000012')],
      },
      {
        id: 'season-title',
        x: 26,
        y: 224,
        fs: 13,
        color: W,
        text: 'The Road to Bethlehem',
        ff: F[700],
      },
      {
        id: 'season-meta',
        x: 26,
        y: 246,
        fs: 9.5,
        color: hex('#C9D1FF'),
        text: '9d 21h left · stop 6 of 14',
        ff: F[500],
      },
      { id: 'season-bar', x: 26, y: 268, w: 247, h: 10, bg: hex('#ffffff33'), radius: 9 },
      { id: 'season-fill', x: 26, y: 268, w: 247 * 0.43, h: 10, bg: hex('#FFD75E') },
      {
        id: 'season-footer',
        x: 12,
        y: 304,
        fs: 9.5,
        color: hex('#5A7A5E'),
        text: 'New season stops unlock as the flock keeps walking',
        ff: F[600],
      },
    )
  }
  return out
}

type Got = Record<
  string,
  {
    x: number
    y: number
    w: number
    h: number
    bg: string
    color: string
    radius: string
    fs: string
    td: string
    op: string
    text: string
  }
>

async function measure(page: Page): Promise<Got> {
  return page.evaluate(() => {
    const u = innerWidth / 299
    const out: Record<string, unknown> = {}
    document.querySelectorAll('[data-testid]').forEach((el) => {
      const r = el.getBoundingClientRect()
      // A card's fill is its last same-sized descendant with a background (the first is the shadow plate).
      const same = [el, ...Array.from(el.querySelectorAll('*'))].filter((k) => {
        const kr = k.getBoundingClientRect()
        return Math.abs(kr.width - r.width) < 1 && Math.abs(kr.height - r.height) < 1
      })
      const filled = same.filter((k) => getComputedStyle(k).backgroundColor !== 'rgba(0, 0, 0, 0)')
      const cs = getComputedStyle(filled.length ? filled[filled.length - 1] : el)
      // Text style comes from the element that holds the text (a button's label is a child of the button).
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) =>
          n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
      })
      const textNode = walker.nextNode()
      const own = getComputedStyle(textNode?.parentElement ?? el)
      out[el.getAttribute('data-testid')!] = {
        x: r.x / u,
        y: (r.y + scrollY) / u,
        w: r.width / u,
        h: r.height / u,
        bg: cs.backgroundColor,
        color: own.color,
        radius: cs.borderTopLeftRadius,
        fs: own.fontSize,
        td: own.textDecorationLine,
        op: getComputedStyle(el).opacity,
        text: (el as HTMLElement).innerText ?? '',
        ff: own.fontFamily,
        svg: (() => {
          const v = el.querySelector('svg')?.getBoundingClientRect()
          return v ? [v.width / u, v.height / u] : null
        })(),
        plate: (() => {
          const k = same.find(
            (k) =>
              k !== el &&
              k.getBoundingClientRect().y - r.y > 0.5 &&
              getComputedStyle(k).backgroundColor !== 'rgba(0, 0, 0, 0)',
          )
          return k
            ? [(k.getBoundingClientRect().y - r.y) / u, getComputedStyle(k).backgroundColor]
            : null
        })(),
      }
    })
    return out as never
  })
}

type Delta = { state: string; width: number; id: string; prop: string; want: unknown; got: unknown }

const channels = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
/** Colors match when every channel is within 1 (alpha within 0.01), so #ffffff8c vs 0.55 is not a delta. */
function sameColor(a: string, b: string) {
  const [x, y] = [channels(a), channels(b)]
  if (x.length === 3) x.push(1)
  if (y.length === 3) y.push(1)
  return x.every((v, i) => Math.abs(v - y[i]) <= (i === 3 ? 0.01 : 1))
}

function compare(spec: Spec, width: number, got: Got): Delta[] {
  const u = width / 299
  const deltas: Delta[] = []
  const add = (id: string, prop: string, want: unknown, g: unknown) =>
    deltas.push({ state: spec.name, width, id, prop, want, got: g })
  for (const w of wants(spec)) {
    const g = got[w.id]
    if (w.absent) {
      if (g) add(w.id, 'present', 'absent', 'present')
      continue
    }
    if (!g) {
      add(w.id, 'exists', 'present', 'missing')
      continue
    }
    for (const k of ['x', 'y', 'w', 'h'] as const) {
      const want = w[k]
      if (want != null && Math.abs(g[k] - want) > 1) add(w.id, k, want, +g[k].toFixed(2))
    }
    if (w.bg && !sameColor(g.bg, w.bg)) add(w.id, 'bg', w.bg, g.bg)
    if (w.color && g.color !== w.color) add(w.id, 'color', w.color, g.color)
    if (w.fs != null && Math.abs(parseFloat(g.fs) / u - w.fs) > 0.2)
      add(w.id, 'fontSize(u)', w.fs, +(parseFloat(g.fs) / u).toFixed(2))
    if (w.radius === 'pill') {
      if (parseFloat(g.radius) < (g.h * u) / 2 - 1) add(w.id, 'radius', 'pill', g.radius)
    } else if (w.radius != null && Math.abs(parseFloat(g.radius) / u - w.radius) > 1)
      add(w.id, 'radius(u)', w.radius, +(parseFloat(g.radius) / u).toFixed(2))
    if (w.text != null && g.text.replace(/\s+/g, ' ').trim() !== w.text)
      add(w.id, 'text', w.text, g.text)
    if (w.strike != null && g.td.includes('line-through') !== w.strike)
      add(w.id, 'line-through', w.strike, g.td)
    if (w.ff && !g.ff.includes(w.ff)) add(w.id, 'font', w.ff, g.ff)
    if (w.svg && (!g.svg || Math.abs(g.svg[0] - w.svg[0]) > 1 || Math.abs(g.svg[1] - w.svg[1]) > 1))
      add(
        w.id,
        'icon size(u)',
        w.svg.join('x'),
        g.svg ? g.svg.map((n) => +n.toFixed(1)).join('x') : 'none',
      )
    if (
      w.plate &&
      (!g.plate || Math.abs(g.plate[0] - w.plate[0]) > 0.5 || !sameColor(g.plate[1], w.plate[1]))
    )
      add(
        w.id,
        'shadow',
        w.plate.join(' '),
        g.plate ? `${+g.plate[0].toFixed(1)} ${g.plate[1]}` : 'none',
      )
    if (w.opacity != null && Math.abs(+g.op - w.opacity) > 0.01)
      add(w.id, 'opacity', w.opacity, g.op)
  }
  return deltas
}

/** Mean absolute RGB difference per horizontal band against the reference render, same scale (1032 px wide). */
async function pixelDiff(page: Page, shot: Buffer, ref: Buffer, width: number) {
  const bands: [string, number, number][] = [
    ['chip+title+subtitle', 0, 105],
    ['segmented', 166, 208],
    ['content (210-556)', 208, 556],
  ]
  const url = (b: Buffer) => `data:image/png;base64,${b.toString('base64')}`
  return page.evaluate(
    async ([a, b, bands, w]) => {
      const load = (src: string) =>
        new Promise<HTMLImageElement>((res, rej) => {
          const i = new Image()
          i.onload = () => res(i)
          i.onerror = rej
          i.src = src
        })
      const [ia, ib] = await Promise.all([load(a as string), load(b as string)])
      const u = (ia.width as number) / 299
      const px = (img: HTMLImageElement) => {
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        return g.getImageData(0, 0, c.width, c.height)
      }
      // The reference renders are the 299 x 647 frame stretched to 1032 x 2292, so rows are 2.6% taller than columns.
      const A = px(ia)
      const B = px(ib)
      const ky = B.height / 647 / (B.width / 299)
      const out: Record<string, number> = { 'reference vertical stretch': +ky.toFixed(4) }
      for (const [name, y0, y1] of bands as [string, number, number][]) {
        let sum = 0
        let n = 0
        let big = 0
        for (
          let y = Math.round(y0 * u);
          y < Math.min(Math.round(y1 * u), A.height, B.height);
          y++
        ) {
          for (let x = 0; x < Math.min(A.width, B.width); x++) {
            const i = (y * A.width + x) * 4
            const j = (Math.min(B.height - 1, Math.round(y * ky)) * B.width + x) * 4
            const d =
              (Math.abs(A.data[i] - B.data[j]) +
                Math.abs(A.data[i + 1] - B.data[j + 1]) +
                Math.abs(A.data[i + 2] - B.data[j + 2])) /
              3
            sum += d
            n++
            if (d > 48) big++
          }
        }
        out[`${name} meanDiff`] = +(sum / n).toFixed(2)
        out[`${name} %px>48`] = +((100 * big) / n).toFixed(2)
      }
      void w
      return out
    },
    [url(shot), url(ref), bands, width] as const,
  )
}

// Registered only when QUESTS_AUDIT=before|after is set (scripts/quests-audit.mjs), so `pnpm verify` never lists it.
if (PHASE)
  test.describe('quests audit', () => {
    mkdirSync(OUT, { recursive: true })

    for (const width of [393, 360]) {
      test.describe(`@${width}`, () => {
        test.use({ viewport: { width, height: 860 }, deviceScaleFactor: 1032 / width })
        for (const spec of SPECS) {
          test(`${spec.name}`, async ({ page }) => {
            const backend = await signIn(page, { request: REQUEST })
            const state: QuestState = { ...emptyState(NOW), ...spec.state }
            backend.weekly = {
              'read-word': state.readDays.length,
              pray: state.prayDays.length,
              'circle-fire': state.fireNights.length,
            }
            await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [
              `quests:v1:${USER}`,
              JSON.stringify(state),
            ] as const)
            // A clock that starts at NOW and keeps ticking (a frozen Date stalls the splash fade).
            await page.addInitScript((t) => {
              const Real = Date
              const off = t - Real.now()
              class Offset extends Real {
                constructor(...a: unknown[]) {
                  if (a.length === 0) super(Real.now() + off)
                  else super(...(a as [number]))
                }
                static now() {
                  return Real.now() + off
                }
              }
              globalThis.Date = Offset as DateConstructor
            }, NOW.getTime())
            await page.goto('/quests', { waitUntil: 'networkidle' })
            await page.getByText('Today’s Harvest').waitFor({ timeout: 15_000 })
            if (spec.segment)
              await page
                .getByRole('tab', { name: ['Daily', 'Weekly', /^Season/][spec.segment] as string })
                .click()
            await page.evaluate(() => document.fonts.ready)
            await page.waitForTimeout(800)
            const got = await measure(page)
            const deltas = compare(spec, width, got)
            const shot = await page.screenshot({ animations: 'disabled' })
            writeFileSync(join(OUT, `${spec.name}@${width}.png`), shot)
            const blank = await page.context().newPage()
            const diff = await pixelDiff(blank, shot, readFileSync(join(REF, spec.ref)), width)
            await blank.close()
            writeFileSync(
              join(OUT, `${spec.name}@${width}.json`),
              JSON.stringify({ deltas, diff, got }, null, 2),
            )
            console.log(`${spec.name}@${width}: ${deltas.length} deltas`, diff)
          })
        }
      })
    }
  })
