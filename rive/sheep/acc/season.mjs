// Clothes that are only found on a season's road, drawn here (they are not in the lab's sheepart.js), in its 200 box with its line:
// ink #2B1B12, 3.5 wide, round. Hats sit in a group shifted -22, neckwear in one shifted -10, as the lab does it.
//   node season.mjs <…/lib/sheep-accessory-art.ts>   writes <kind>-<id>.svg here and the same art into the app's file;
// then convert.sh's `rive svg` line turns each SVG into RML.
import { readFileSync, writeFileSync } from 'node:fs'

const L = 'stroke="#2B1B12" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"'
const f = (v) => +v.toFixed(1)
const poly = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`

// ---- the evergreen wreath: a garland along the scarf's own curve, its edges cut into needles, with three pairs of berries
const curve = (t) => {
  const u = 1 - t
  return [u * u * 54 + 2 * u * t * 100 + t * t * 146, u * u * 147 + 2 * u * t * 173 + t * t * 147]
}
const across = (t, d) => {
  const [x, y] = curve(t),
    dx = 92,
    dy = 52 * (1 - 2 * t),
    l = Math.hypot(dx, dy)
  return [x - (dy / l) * d, y + (dx / l) * d]
}
const N = 22
const edge = (near, far) =>
  Array.from({ length: N + 1 }, (_, i) => across(i / N, i % 2 ? far : near))
const garland = poly([...edge(1, -3), ...edge(16, 22).reverse()])
const needles = Array.from({ length: 10 }, (_, i) => {
  const t = (i + 0.75) / 10.5,
    a = across(t, 4),
    b = across(t + 0.022, 12)
  return `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`
}).join('')
const berries = [0.2, 0.5, 0.8].map((t) => [across(t - 0.03, 8), across(t + 0.035, 11)]).flat()
const wreath =
  `<path d="${garland}" fill="#5DAE48" ${L}/><path d="${needles}" fill="none" stroke="#A2DB7C" stroke-width="3" stroke-linecap="round"/>` +
  `<g fill="#D9534A" stroke="#2B1B12" stroke-width="2.4">${berries.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="4.6"/>`).join('')}</g>`

// ---- the Bethlehem star band: the beanie's cuff, bent over the wool, with the star of eight points on its front
const star = (cx, cy) => {
  const points = [29, 21, 22, 21], // up, right, down, left; shorter ones between them
    at = (a, r) => [cx + r * Math.sin(a), cy - r * Math.cos(a)]
  return poly(
    Array.from({ length: 16 }, (_, i) =>
      at((i * Math.PI) / 8, i % 2 ? 11 : i % 4 ? 16.5 : points[i / 4]),
    ),
  )
}
const band =
  `<path d="M51 81Q100 53 149 81L146 95Q100 69 54 95Z" fill="#6C7BD9" ${L}/>` +
  `<path d="M61 83.5Q100 65 139 83.5" fill="none" stroke="#FFE9A8" stroke-width="3" stroke-linecap="round"/>` +
  `<path d="${star(100, 66)}" fill="#F6C443" ${L}/><circle cx="100" cy="66" r="5" fill="#FFF3B8"/>`

const SEASON = {
  hat: { star: `<g transform="translate(0 -22)">${band}</g>` },
  neck: { wreath: `<g transform="translate(0 -10)">${wreath}</g>` },
}
const app = process.argv[2],
  [head, json] = readFileSync(app, 'utf8').split(/(?<== )(?=\{)/),
  art = JSON.parse(json)
for (const [kind, list] of Object.entries(SEASON))
  for (const [id, inner] of Object.entries(list)) {
    writeFileSync(
      new URL(`${kind}-${id}.svg`, import.meta.url),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">${inner}</svg>\n`,
    )
    art[kind][id] = inner
  }
writeFileSync(app, `${head}${JSON.stringify(art, null, 2)}\n`)
