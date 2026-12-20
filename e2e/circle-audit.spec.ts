// Circle 1:1 audit. Not part of `pnpm verify`: it only runs with CIRCLE_AUDIT=before|after.
//   pnpm verify screenshots                         # builds artifacts/web
//   CIRCLE_AUDIT=after pnpm exec playwright test e2e/circle-audit.spec.ts
// Walks the reference's six states in order (01 initial, 02 bleat, 03 a member lit, 04 prayed, 05 cheered, 06 bonfire)
// at 393 and 360 wide, measures every element against docs/circle-reference (SPEC.md, circle.css, the template) in
// design units (u = width / 299), and diffs each capture against the reference render (true 299:647, 1032 px wide).
// Output: artifacts/circle-audit/<phase>/.
import { test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { signIn } from './support/signed-in'

const PHASE = process.env.CIRCLE_AUDIT
const OUT = join('artifacts', 'circle-audit', PHASE ?? 'none')
const REF = join('docs', 'circle-reference', 'screens')

const hex = (h: string) => {
  let n = h.replace('#', '')
  if (n.length === 3) n = [...n].map((c) => c + c).join('')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16))
  const a = n.length === 8 ? parseInt(n.slice(6, 8), 16) / 255 : 1
  return a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`
}
const F = {
  500: 'Rubik_500Medium',
  600: 'Rubik_600SemiBold',
  700: 'Rubik_700Bold',
  800: 'Rubik_800ExtraBold_Italic',
}
const W = hex('#fff')

type State = {
  name: string
  ref: string
  fire: [string, string]
  litCount: number
  prayed: boolean
  cheered: boolean
  toast?: string
  /** Who the caller has nudged (their name reads "Nudge sent"). */
  nudged?: string
  who: [string, string]
  newTag: string
}
const STATES: State[] = [
  {
    name: '01-initial',
    ref: '01-circle-initial-4of6.png',
    fire: ['Tonight’s fire', '4 of 6 shepherds have lit it'],
    litCount: 4,
    prayed: false,
    cheered: false,
    who: ['Rachel · 3 prayed', 'Gideon · 5 cheers'],
    newTag: '2 new',
  },
  {
    name: '02-bleat',
    ref: '02-circle-bleat-toast.png',
    fire: ['Tonight’s fire', '4 of 6 shepherds have lit it'],
    litCount: 4,
    prayed: false,
    cheered: false,
    toast: 'Nudge sent to Ezra',
    nudged: 'Ezra',
    who: ['Rachel · 3 prayed', 'Gideon · 5 cheers'],
    newTag: '2 new',
  },
  {
    name: '03-5of6',
    ref: '03-circle-5of6-after-member-lit.png',
    fire: ['Tonight’s fire', '5 of 6 shepherds have lit it'],
    litCount: 5,
    prayed: false,
    cheered: false,
    toast: 'Ezra lit the fire!',
    who: ['Rachel · 3 prayed', 'Gideon · 5 cheers'],
    newTag: '2 new',
  },
  {
    name: '04-prayed',
    ref: '04-circle-prayed-toast.png',
    fire: ['Tonight’s fire', '5 of 6 shepherds have lit it'],
    litCount: 5,
    prayed: true,
    cheered: false,
    toast: 'Rachel will see you prayed',
    who: ['Rachel · 4 prayed', 'Gideon · 5 cheers'],
    newTag: '1 new',
  },
  {
    name: '05-cheered',
    ref: '05-circle-cheered-toast.png',
    fire: ['Tonight’s fire', '5 of 6 shepherds have lit it'],
    litCount: 5,
    prayed: true,
    cheered: true,
    toast: 'Gideon felt that',
    who: ['Rachel · 4 prayed', 'Gideon · 6 cheers'],
    newTag: '1 new',
  },
  {
    name: '06-bonfire',
    ref: '06-circle-bonfire-6of6.png',
    fire: ['Bonfire night', 'Everyone is here. Bonfire!'],
    litCount: 6,
    prayed: true,
    cheered: true,
    toast: 'Lydia lit the fire!',
    who: ['Rachel · 4 prayed', 'Gideon · 6 cheers'],
    newTag: '1 new',
  },
]
const NAMES = ['You', 'Rachel', 'Gideon', 'Naomi', 'Ezra', 'Lydia']

type Want = {
  id: string
  x?: number
  y?: number
  w?: number
  h?: number
  /** Horizontal centre, for centred elements. */
  cx?: number
  bg?: string
  radius?: number | 'pill'
  fs?: number
  color?: string
  text?: string
  ff?: string
  svg?: [number, number]
  plate?: [number, string]
  absent?: boolean
}

function wants(s: State): Want[] {
  const out: Want[] = [
    { id: 'chip', y: 20, cx: 149.5, bg: hex('#00000080'), radius: 'pill' },
    { id: 'chip-text', fs: 10, color: W, text: 'Day 12 together', ff: F[700] },
    {
      id: 'title-text',
      y: 46,
      cx: 149.5,
      fs: 21,
      color: W,
      text: 'THE EVENING CIRCLE',
      ff: F[800],
    },
    { id: 'panel', x: 0, y: 246, w: 299, bg: hex('#F3E7CF'), radius: 16 },
    // six members: one sheep each (Design Lab v4.7 SL[6]); the lit ones are awake, the rest sleep
    { id: 'sheep-main', x: 10, y: 134, w: 92, h: 90 },
    { id: 'sheep-1', x: 196, y: 136, w: 90, h: 88 },
    { id: 'sheep-2', x: 8, y: 104, w: 58, h: 56 },
    { id: 'sheep-3', x: 76, y: 98, w: 60, h: 58 },
    { id: 'sheep-4', x: 160, y: 98, w: 60, h: 58 },
    { id: 'sheep-5', x: 232, y: 106, w: 58, h: 56 },
    {
      id: 'fire-card',
      x: 12,
      y: 258,
      w: 275,
      h: 52,
      bg: W,
      radius: 13,
      plate: [2, hex('#00000012')],
    },
    { id: 'fire-tile', x: 22, y: 267, w: 34, h: 34, bg: hex('#FFE9C8'), radius: 11, svg: [22, 22] },
    {
      id: 'fire-title',
      x: 66,
      y: 267,
      fs: 11.5,
      color: hex('#3D3D3D'),
      text: s.fire[0],
      ff: F[700],
    },
    {
      id: 'fire-subtitle',
      x: 66,
      y: 284,
      fs: 8.5,
      color: hex('#8A8A8A'),
      text: s.fire[1],
      ff: F[500],
    },
    { id: 'pips', x: 219, y: 270, w: 58 },
  ]
  NAMES.forEach((n, i) => {
    // centred row, gap 5 at six members; a nudged sleeper's name reads "Nudge sent" (gold, 8px bold)
    const sent = s.nudged === n
    out.push(
      { id: `member-${i}-av`, x: 16.5 + i * 46, y: 320, w: 36, h: 36, radius: 'pill' },
      sent
        ? {
            id: `member-${i}-name`,
            y: 359,
            fs: 8,
            color: hex('#A8742C'),
            text: 'Nudge sent',
            ff: F[700],
          }
        : { id: `member-${i}-name`, y: 359, fs: 8.5, color: hex('#5A4A2E'), text: n, ff: F[600] },
    )
  })
  out.push(
    {
      id: 'card-prayer',
      x: 12,
      y: 384,
      w: 275,
      h: 92,
      bg: W,
      radius: 14,
      plate: [2, hex('#00000012')],
    },
    {
      id: 'prayer-title',
      x: 24,
      y: 393,
      fs: 11.5,
      color: hex('#3D3D3D'),
      text: 'Prayer wall',
      ff: F[700],
    },
    {
      id: 'new-tag',
      y: 393,
      bg: hex('#E0483E'),
      radius: 'pill',
      fs: 8,
      color: W,
      text: s.newTag,
      ff: F[700],
    },
    {
      id: 'prayer-body',
      x: 24,
      y: 412,
      fs: 10.5,
      color: hex('#4A4A4A'),
      text: 'Pray for my exam on Friday, I’m nervous but trusting.',
      ff: F[500],
    },
    { id: 'prayer-who', fs: 8.5, color: hex('#8A8A8A'), text: s.who[0], ff: F[600] },
    {
      id: 'pray-button',
      y: 440,
      h: 28,
      bg: hex(s.prayed ? '#E5F2CE' : '#5DAE48'),
      radius: 10,
      plate: [3, hex(s.prayed ? '#C9DDB1' : '#438832')],
      fs: 10.5,
      color: hex(s.prayed ? '#4E8B3A' : '#ffffff'),
      text: s.prayed ? 'Prayed +5' : 'I prayed',
      ff: F[600],
    },
    {
      id: 'card-cheer',
      x: 12,
      y: 484,
      w: 275,
      h: 72,
      bg: W,
      radius: 14,
      plate: [2, hex('#00000012')],
    },
    {
      id: 'praise-body',
      x: 24,
      y: 495,
      fs: 10.5,
      color: hex('#4A4A4A'),
      text: 'Got the job! God opened the door.',
      ff: F[500],
    },
    { id: 'cheer-who', fs: 8.5, color: hex('#8A8A8A'), text: s.who[1], ff: F[600] },
    {
      id: 'cheer-button',
      y: 520,
      h: 28,
      bg: hex(s.cheered ? '#FFF0C8' : '#F2B632'),
      radius: 10,
      plate: [3, hex(s.cheered ? '#EBD08A' : '#C98F12')],
      fs: 10.5,
      color: hex(s.cheered ? '#9A6B00' : '#5A3D00'),
      text: s.cheered ? 'Cheered' : 'Cheer',
      ff: F[600],
    },
  )
  if (s.toast)
    out.push({
      id: 'toast',
      y: 222,
      cx: 149.5,
      bg: hex('#3B2A5E'),
      radius: 'pill',
      fs: 10,
      color: W,
      text: s.toast,
      ff: F[600],
    })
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
    text: string
    ff: string
    svg: number[] | null
    plate: [number, string] | null
  }
>

async function measure(page: Page): Promise<Got> {
  return page.evaluate(() => {
    const u = innerWidth / 299
    const out: Record<string, unknown> = {}
    document.querySelectorAll('[data-testid]').forEach((el) => {
      const r = el.getBoundingClientRect()
      const same = [el, ...Array.from(el.querySelectorAll('*'))].filter((k) => {
        const kr = k.getBoundingClientRect()
        return Math.abs(kr.width - r.width) < 1 && Math.abs(kr.height - r.height) < 1
      })
      const filled = same.filter((k) => getComputedStyle(k).backgroundColor !== 'rgba(0, 0, 0, 0)')
      const cs = getComputedStyle(filled.length ? filled[filled.length - 1] : el)
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) =>
          n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
      })
      const own = getComputedStyle(walker.nextNode()?.parentElement ?? el)
      out[el.getAttribute('data-testid')!] = {
        x: r.x / u,
        y: (r.y + scrollY) / u,
        w: r.width / u,
        h: r.height / u,
        bg: cs.backgroundColor,
        color: own.color,
        radius: cs.borderTopLeftRadius,
        fs: own.fontSize,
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
function sameColor(a: string, b: string) {
  const [x, y] = [channels(a), channels(b)]
  if (x.length === 3) x.push(1)
  if (y.length === 3) y.push(1)
  return x.every((v, i) => Math.abs(v - y[i]) <= (i === 3 ? 0.01 : 1))
}

function compare(s: State, width: number, got: Got): Delta[] {
  const u = width / 299
  const deltas: Delta[] = []
  const add = (id: string, prop: string, want: unknown, g: unknown) =>
    deltas.push({ state: s.name, width, id, prop, want, got: g })
  for (const w of wants(s)) {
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
    if (w.cx != null && Math.abs(g.x + g.w / 2 - w.cx) > 1)
      add(w.id, 'centre x', w.cx, +(g.x + g.w / 2).toFixed(2))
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
  }
  // Edges that depend on a label's width: the buttons and the red tag end at fixed distances from the card's right edge.
  for (const [id, right] of [
    ['pray-button', 278],
    ['cheer-button', 278],
    ['new-tag', 277],
  ] as const) {
    const g = got[id]
    if (g && Math.abs(g.x + g.w - right) > 1) add(id, 'right edge', right, +(g.x + g.w).toFixed(2))
  }
  return deltas
}

/** Mean absolute RGB difference per horizontal band against the reference render, both 1032 px wide. */
async function pixelDiff(page: Page, shot: Buffer, ref: Buffer) {
  const bands: [string, number, number][] = [
    ['sky + chip + title (0-105)', 0, 105],
    ['sheep + fire scene (105-246)', 105, 246],
    ['fire card + members (246-380)', 246, 380],
    ['wall + cheer (380-560)', 380, 560],
  ]
  const url = (b: Buffer) => `data:image/png;base64,${b.toString('base64')}`
  return page.evaluate(
    async ([a, b, bands]) => {
      const load = (src: string) =>
        new Promise<HTMLImageElement>((res, rej) => {
          const i = new Image()
          i.onload = () => res(i)
          i.onerror = rej
          i.src = src
        })
      const [ia, ib] = await Promise.all([load(a as string), load(b as string)])
      const px = (img: HTMLImageElement) => {
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        return g.getImageData(0, 0, c.width, c.height)
      }
      const A = px(ia)
      const B = px(ib)
      const u = A.width / 299
      const ky = B.height / 647 / (B.width / 299)
      const out: Record<string, number> = { 'reference vertical ratio': +ky.toFixed(4) }
      for (const [name, y0, y1] of bands as [string, number, number][]) {
        let sum = 0,
          n = 0,
          big = 0
        for (let y = Math.round(y0 * u); y < Math.min(Math.round(y1 * u), A.height, B.height); y++)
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
        out[`${name} meanDiff`] = +(sum / n).toFixed(2)
        out[`${name} %px>48`] = +((100 * big) / n).toFixed(2)
      }
      return out
    },
    [url(shot), url(ref), bands] as const,
  )
}

if (PHASE)
  test.describe('circle audit', () => {
    mkdirSync(OUT, { recursive: true })
    for (const width of [393, 360]) {
      test.describe(`@${width}`, () => {
        // A true 299:647 screen, captured 1032 px wide like the reference renders.
        test.use({
          viewport: { width, height: Math.round((width * 647) / 299) },
          deviceScaleFactor: 1032 / width,
        })
        test(`walk 01..06`, async ({ page }) => {
          let backend: { lightFor: (i: number, day: string) => void } | undefined
          await signIn(page, { circle: { lit: [0, 1, 2, 3], onBackend: (b) => (backend = b) } })
          await page.goto('/circle', { waitUntil: 'networkidle' })
          await page.getByText('4 of 6 shepherds have lit it').waitFor({ timeout: 20_000 })
          await page.evaluate(() => document.fonts.ready)
          const today = await page.evaluate(() => {
            const d = new Date()
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          })
          // Leave the page and come back: the app refetches tonight (what a realtime push would also trigger).
          const refetch = () =>
            page.evaluate(() => {
              const set = (v: string) =>
                Object.defineProperty(document, 'visibilityState', {
                  configurable: true,
                  get: () => v,
                })
              set('hidden')
              document.dispatchEvent(new Event('visibilitychange'))
              set('visible')
              document.dispatchEvent(new Event('visibilitychange'))
            })
          const steps: Record<string, () => Promise<void>> = {
            '01-initial': async () => undefined,
            '02-bleat': () =>
              page.getByRole('button', { name: 'Ezra, asleep. Send a nudge' }).click(),
            '03-5of6': async () => {
              backend!.lightFor(4, today)
              await refetch()
            },
            '04-prayed': () => page.getByRole('button', { name: 'I prayed for Rachel' }).click(),
            '05-cheered': () => page.getByRole('button', { name: 'Cheer Gideon' }).click(),
            '06-bonfire': async () => {
              backend!.lightFor(5, today)
              await refetch()
            },
          }
          for (const s of STATES) {
            await steps[s.name]()
            if (s.toast)
              await page
                .getByTestId('toast')
                .filter({ hasText: s.toast })
                .waitFor({ timeout: 10_000 })
            await page.waitForTimeout(700)
            const got = await measure(page)
            const deltas = compare(s, width, got)
            const shot = await page.screenshot({ animations: 'disabled' })
            writeFileSync(join(OUT, `${s.name}@${width}.png`), shot)
            const blank = await page.context().newPage()
            const diff = await pixelDiff(blank, shot, readFileSync(join(REF, s.ref)))
            await blank.close()
            writeFileSync(
              join(OUT, `${s.name}@${width}.json`),
              JSON.stringify({ deltas, diff, got }, null, 2),
            )
            console.log(
              `${s.name}@${width}: ${deltas.length} deltas`,
              JSON.stringify(deltas.map((d) => `${d.id}.${d.prop}: want ${d.want} got ${d.got}`)),
              diff,
            )
          }
        })
      })
    }
  })
