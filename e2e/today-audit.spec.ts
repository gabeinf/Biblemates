// Today 1:1 audit. Not part of `pnpm verify`: it only runs with TODAY_AUDIT=before|after (scripts/today-audit.mjs).
// For each reference state (screenshots 01-06) at 393 and 360 wide it drives the real UI (taps on goals and weather),
// measures every element against docs/today-reference (SPEC.md, today.css, today.template.html, today.wire.js) and
// diffs the capture against the reference render. Output: artifacts/today-audit/<phase>/.
import { test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { signIn } from './support/signed-in'
import { finishGoal } from './support/sessions'
import { arcPoint } from '../apps/mobile/src/lib/today-goals'

const PHASE = process.env.TODAY_AUDIT
const OUT = join('artifacts', 'today-audit', PHASE ?? 'none')
const REF = join('docs', 'today-reference', 'screens')

const PERIOD = ['Good morning', 'Midday', 'Afternoon', 'Evening rest']
const MSG = [
  'Read, pray, love. Three small steps today.',
  'Morning Word is in. He goes ahead of you.',
  'Halfway. The sun is high and you are not alone.',
  'You reached the evening. A star is waiting for you.',
]
const WEATHER_MSG = [
  'Glad to walk with you in the sun, baa!',
  'A little cloud never hid the sun for long.',
  'Clouds pass. He stays.',
  'Even in the rain, he restores my soul.',
  'I am right here. You are not alone in the valley.',
]
const T = [0, 0.2, 0.5, 0.8]
const GOALS = [
  { key: 'read', y: 408, title: 'Read John 3', tag: 'Morning · 3 min' },
  { key: 'pray', y: 462, title: 'Pray for a friend', tag: 'Midday · 1 min' },
  { key: 'love', y: 516, title: 'Show love to someone', tag: 'Evening · anything counts' },
]

type Spec = { name: string; ref: string; weather: number | null; n: number; msgWeather: boolean }
const SPECS: Spec[] = [
  { name: '01', ref: '01-today-initial-0of3.png', weather: null, n: 0, msgWeather: false },
  { name: '02', ref: '02-today-rainy-selected.png', weather: 3, n: 0, msgWeather: true },
  { name: '03', ref: '03-today-1of3-morning-word.png', weather: null, n: 1, msgWeather: false },
  { name: '04', ref: '04-today-2of3.png', weather: 3, n: 2, msgWeather: false },
  { name: '05', ref: '05-today-3of3-evening-rest.png', weather: null, n: 3, msgWeather: false },
  { name: '06', ref: '06-today-3of3-sunny-selected.png', weather: 0, n: 3, msgWeather: true },
]

type Box = { x: number; y: number; w: number; h: number }
type Got = Record<string, (Box & { bg: string; color: string; fs: string; ff: string; op: string; td: string; text: string; radius: string }) | null>

/** Measures the elements by test id, in reference px relative to the screen's top-left. */
async function measure(page: Page, width: number): Promise<Got> {
  return page.evaluate((w) => {
    const u = w / 299
    const root = document.querySelector('[data-testid="today-screen"]')!.getBoundingClientRect()
    const el = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
    const info = (e: HTMLElement | null) => {
      if (!e) return null
      const r = e.getBoundingClientRect()
      const cs = getComputedStyle(e)
      return {
        x: (r.left - root.left) / u,
        y: (r.top - root.top) / u,
        w: r.width / u,
        h: r.height / u,
        bg: cs.backgroundColor,
        color: cs.color,
        fs: cs.fontSize,
        ff: cs.fontFamily,
        op: cs.opacity,
        td: cs.textDecorationLine,
        radius: cs.borderTopLeftRadius,
        text: e.textContent ?? '',
      }
    }
    // The deepest element whose own text is exactly `t`, inside `scope`.
    const textIn = (scope: HTMLElement | null, t: string) => {
      if (!scope) return null
      const all = [...scope.querySelectorAll('*')] as HTMLElement[]
      return info(all.reverse().find((e) => e.textContent === t && e.children.length === 0) ?? null)
    }
    const out: Got = {}
    for (const id of ['menu', 'sheep-main', 'path-card', 'msg-bar', 'heart-strip', 'goals-header', 'period', 'path-message', 'goals-left', 'marker', 'stop-0', 'stop-1', 'stop-2', 'end-node', 'goal-read', 'goal-pray', 'goal-love'])
      out[id] = info(el(id))
    for (const g of ['read', 'pray', 'love']) {
      const card = el(`goal-${g}`)
      const slab = card?.firstElementChild?.firstElementChild as HTMLElement | undefined
      out[`goal-${g}-face`] = info((slab?.lastElementChild as HTMLElement) ?? null)
      out[`goal-${g}-plate`] = info((slab?.firstElementChild as HTMLElement) ?? null)
      out[`goal-${g}-fade`] = info((card?.firstElementChild as HTMLElement) ?? null)
    }
    const goalText: Record<string, string[]> = {
      read: ['Read John 3', 'Morning · 3 min'],
      pray: ['Pray for a friend', 'Midday · 1 min'],
      love: ['Show love to someone', 'Evening · anything counts'],
    }
    for (const [g, [title, tag]] of Object.entries(goalText)) {
      out[`goal-${g}-title`] = textIn(el(`goal-${g}`), title)
      out[`goal-${g}-tag`] = textIn(el(`goal-${g}`), tag)
    }
    out['card-title'] = textIn(el('path-card'), 'Today’s Path')
    out['heart-label'] = textIn(el('heart-strip'), 'How’s your heart?')
    out['seeds-5'] = textIn(el('goal-read'), '5')
    return out
  }, width)
}

const hex = (h: string) => {
  let v = h.replace('#', '')
  if (v.length === 3) v = v.replace(/./g, '$&$&')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16))
  const a = v.length === 8 ? parseInt(v.slice(6, 8), 16) / 255 : 1
  return a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`
}
const sameColor = (a: string, b: string) => {
  const n = (s: string) => (s.match(/[\d.]+/g) ?? []).map(Number)
  const [x, y] = [n(a), n(b)]
  if (x.length < 3 || y.length < 3) return false
  return [0, 1, 2].every((i) => Math.abs(x[i] - y[i]) <= 2) && Math.abs((x[3] ?? 1) - (y[3] ?? 1)) <= 0.02
}

type Want = { id: string; x?: number; y?: number; w?: number; h?: number; bg?: string; radius?: number; fs?: number; color?: string; text?: string; ff?: string; strike?: boolean; op?: number }

function wants(s: Spec): Want[] {
  const F = { 400: 'Rubik_400Regular', 500: 'Rubik_500Medium', 600: 'Rubik_600SemiBold', 700: 'Rubik_700Bold' }
  const W = hex('#fff')
  const node = (t: number, id: string): Want => {
    const [px, py] = arcPoint(t)
    return { id, x: 12 + px - 12.5, y: 236 + 24 + py - 12.5, w: 25, h: 25 }
  }
  const out: Want[] = [
    { id: 'menu', x: 10, y: 58, w: 23, h: 17 },
    { id: 'sheep-main', x: 82, y: 102, w: 135, h: 130 },
    { id: 'path-card', x: 12, y: 236, w: 275, h: 104, bg: hex('#5F9249'), radius: 14 },
    { id: 'card-title', x: 23, fs: 11.5, color: W, text: 'Today’s Path', ff: F[700] },
    { id: 'period', fs: 11.5, color: W, text: PERIOD[s.n], ff: F[400] },
    { id: 'msg-bar', x: 16, y: 318, w: 267, h: 20, bg: hex('#537F40') },
    { id: 'path-message', fs: 9, color: W, text: s.msgWeather && s.weather != null ? WEATHER_MSG[s.weather] : MSG[s.n], ff: F[400], h: 11 },
    node(T[s.n], 'marker'),
    node(0.2, 'stop-0'),
    node(0.5, 'stop-1'),
    node(0.8, 'stop-2'),
    node(1, 'end-node'),
    { id: 'heart-strip', x: 12, y: 346, w: 275, h: 34, bg: hex('#ffffff26'), radius: 12 },
    { id: 'heart-label', fs: 11, color: W, text: 'How’s your heart?', ff: F[600] },
    { id: 'goals-header', x: 19, y: 387 },
    { id: 'goals-left', fs: 11.5, color: W, text: s.n === 3 ? 'All done for today!' : `${3 - s.n} ${3 - s.n === 1 ? 'goal' : 'goals'} left for today!`, ff: F[600] },
  ]
  GOALS.forEach((g, i) => {
    const done = i < s.n
    out.push(
      { id: `goal-${g.key}`, x: 12, y: g.y, w: 275, h: 50 },
      { id: `goal-${g.key}-face`, bg: hex('#ffffff'), radius: 14 },
      { id: `goal-${g.key}-plate`, y: g.y + 2, bg: hex('#00000012'), radius: 14 },
      { id: `goal-${g.key}-fade`, op: done ? 0.7 : 1 },
      { id: `goal-${g.key}-title`, fs: 11.5, color: hex('#3D3D3D'), text: g.title, ff: F[600], strike: done },
      { id: `goal-${g.key}-tag`, fs: 8.5, color: hex('#8A8A8A'), text: g.tag, ff: F[500], strike: done },
    )
  })
  out.push({ id: 'seeds-5', fs: 10, color: hex('#777777'), text: '5', ff: F[400] })
  return out
}

type Delta = { state: string; width: number; id: string; prop: string; want: unknown; got: unknown }
function compare(s: Spec, width: number, got: Got): Delta[] {
  const u = width / 299
  const deltas: Delta[] = []
  const add = (id: string, prop: string, want: unknown, g: unknown) => deltas.push({ state: s.name, width, id, prop, want, got: g })
  for (const w of wants(s)) {
    const g = got[w.id]
    if (!g) {
      add(w.id, 'exists', 'present', 'missing')
      continue
    }
    for (const k of ['x', 'y', 'w', 'h'] as const) if (w[k] != null && Math.abs(g[k] - w[k]!) > 1) add(w.id, k, w[k], +g[k].toFixed(2))
    if (w.bg && !sameColor(g.bg, w.bg)) add(w.id, 'bg', w.bg, g.bg)
    if (w.color && !sameColor(g.color, w.color)) add(w.id, 'color', w.color, g.color)
    if (w.fs != null && Math.abs(parseFloat(g.fs) / u - w.fs) > 0.2) add(w.id, 'fontSize(u)', w.fs, +(parseFloat(g.fs) / u).toFixed(2))
    if (w.radius != null && Math.abs(parseFloat(g.radius) / u - w.radius) > 1) add(w.id, 'radius(u)', w.radius, +(parseFloat(g.radius) / u).toFixed(2))
    if (w.text != null && g.text.replace(/\s+/g, ' ').trim() !== w.text) add(w.id, 'text', w.text, g.text)
    if (w.ff && !g.ff.includes(w.ff)) add(w.id, 'font', w.ff, g.ff)
    if (w.strike != null && g.td.includes('line-through') !== w.strike) add(w.id, 'line-through', w.strike, g.td)
    if (w.op != null && Math.abs(+g.op - w.op) > 0.01) add(w.id, 'opacity', w.op, g.op)
  }
  return deltas
}

/** Mean absolute RGB difference per horizontal band against the reference render (true 299:647, 1032 px wide). */
async function pixelDiff(page: Page, shot: Buffer, ref: Buffer) {
  const bands: [string, number, number][] = [
    ['scene + sheep (0-236)', 0, 236],
    ['path card (236-340)', 236, 340],
    ['heart + header (340-406)', 340, 406],
    ['goals (406-566)', 406, 566],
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
      const ua = A.width / 299
      const ky = B.height / 647 / (B.width / 299)
      const out: Record<string, number> = { 'reference vertical stretch': +ky.toFixed(4) }
      for (const [name, y0, y1] of bands as [string, number, number][]) {
        let sum = 0
        let n = 0
        let big = 0
        for (let y = Math.round(y0 * ua); y < Math.min(Math.round(y1 * ua), A.height, B.height); y++) {
          for (let x = 0; x < Math.min(A.width, B.width); x++) {
            const i = (y * A.width + x) * 4
            const j = (Math.min(B.height - 1, Math.round(y * ky)) * B.width + x) * 4
            const d = (Math.abs(A.data[i] - B.data[j]) + Math.abs(A.data[i + 1] - B.data[j + 1]) + Math.abs(A.data[i + 2] - B.data[j + 2])) / 3
            sum += d
            n++
            if (d > 48) big++
          }
        }
        out[`${name} meanDiff`] = +(sum / n).toFixed(2)
        out[`${name} %px>48`] = +((100 * big) / n).toFixed(2)
      }
      return out
    },
    [url(shot), url(ref), bands] as const,
  )
}

// Registered only when TODAY_AUDIT=before|after is set, so `pnpm verify` never lists it.
if (PHASE)
  test.describe('today audit', () => {
    mkdirSync(OUT, { recursive: true })
    for (const width of [393, 360]) {
      test.describe(`@${width}`, () => {
        test.use({ viewport: { width, height: Math.round((647 * width) / 299) + 140 }, deviceScaleFactor: 1032 / width })
        // Every message must sit on one line in the 20 u bar: the text's natural width (scrollWidth) must fit its box.
        test('messages fit one line', async ({ page }) => {
          await signIn(page)
          await page.goto('/today', { waitUntil: 'networkidle' })
          await page.getByText('Today’s Path').waitFor({ timeout: 15_000 })
          const widths: Record<string, { text: number; box: number; fits: boolean }> = {}
          const read = async (label: string) => {
            const r = await page.evaluate(() => {
              const e = document.querySelector('[data-testid="path-message"]') as HTMLElement
              const inner = document.createRange()
              inner.selectNodeContents(e)
              // The room the text has: the bar minus its 14 u padding on both sides.
              const bar = document.querySelector('[data-testid="msg-bar"]') as HTMLElement
              return { text: inner.getBoundingClientRect().width, box: bar.clientWidth - 28 * (bar.clientWidth / 267), lineHeight: e.clientHeight, fontSize: parseFloat(getComputedStyle(e).fontSize) }
            })
            // One line: the natural text width fits the room, and the element is one line tall (line height 11 u).
            widths[label] = { text: +r.text.toFixed(1), box: +r.box.toFixed(1), fits: r.text <= r.box && r.lineHeight <= r.fontSize * 1.6 }
          }
          for (let k = 0; k < 5; k++) {
            await page.getByTestId(`weather-${k}`).click()
            await read(WEATHER_MSG[k])
          }
          for (const g of GOALS) {
            await finishGoal(page, g.key)
            await read(MSG[GOALS.indexOf(g) + 1])
          }
          writeFileSync(join(OUT, `messages@${width}.json`), JSON.stringify(widths, null, 2))
          const bad = Object.entries(widths).filter(([, v]) => !v.fits)
          console.log(`messages@${width}: ${bad.length} do not fit`, JSON.stringify(widths))
        })
        for (const spec of SPECS) {
          test(spec.name, async ({ page }) => {
            await signIn(page)
            await page.goto('/today', { waitUntil: 'networkidle' })
            await page.getByText('Today’s Path').waitFor({ timeout: 15_000 })
            // Drive the real UI to the state: weather first (as in screenshots 02 and 04), goals (each finished in its guided session), then weather last (06).
            const weather = ['Sunny', 'Partly cloudy', 'Cloudy', 'Rainy', 'Stormy']
            if (spec.weather != null && !spec.msgWeather) await page.getByRole('radio', { name: weather[spec.weather] }).click()
            for (const g of GOALS.slice(0, spec.n)) await finishGoal(page, g.key)
            if (spec.weather != null && spec.msgWeather) await page.getByRole('radio', { name: weather[spec.weather] }).click()
            await page.evaluate(() => document.fonts.ready)
            await page.waitForTimeout(800)
            const got = await measure(page, width)
            const deltas = compare(spec, width, got)
            const shot = await page.screenshot({ animations: 'disabled' })
            writeFileSync(join(OUT, `${spec.name}@${width}.png`), shot)
            const blank = await page.context().newPage()
            const diff = await pixelDiff(blank, shot, readFileSync(join(REF, spec.ref)))
            await blank.close()
            writeFileSync(join(OUT, `${spec.name}@${width}.json`), JSON.stringify({ deltas, diff, got }, null, 2))
            console.log(`${spec.name}@${width}: ${deltas.length} deltas`, diff)
          })
        }
      })
    }
  })
