import { readFileSync, writeFileSync } from 'node:fs'
import vm from 'node:vm'
const src = readFileSync(process.env.HOME + '/Downloads/custom-sheep-t3/lab-source/sheepart.js', 'utf8')
const doc = { createElement: () => ({ set innerHTML(v) {}, firstChild: {} }), body: { appendChild() {} }, head: { appendChild() {} } }
const ctx = { document: doc, window: {}, console, setTimeout }
vm.createContext(ctx)
vm.runInContext(src.replace(/^const SA=/m, 'var SA='), ctx)
const SA = ctx.SA
// glasses re-fit to the Rive sheep: lens centres sit on its eyes (lab x 80/120 -> +-27 sheep units at k=1.35), lens radius ~15 sheep units
const G = 'stroke="#2B1B12" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"'
const heart = (x) => `<path transform="translate(${x} 107) scale(.8)" d="M0 12C-17 2-15-12-6-12-2-12 0-9 0-6 0-9 2-12 6-12 15-12 17 2 0 12z" fill="#F06A8A" stroke="#2B1B12" stroke-width="3.9" stroke-linejoin="round"/>`
const GLASSES = {
  round: `<g fill="#ffffff55" ${G}><circle cx="80" cy="107" r="11.5"/><circle cx="120" cy="107" r="11.5"/><path d="M91.5 105q8.5-4 17 0" fill="none"/></g>`,
  sun: `<g ${G}><rect x="67" y="98" width="26" height="18" rx="7" fill="#2B2B33"/><rect x="107" y="98" width="26" height="18" rx="7" fill="#2B2B33"/><path d="M93 103h14" fill="none"/></g><path d="M72 103h7M112 103h7" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>`,
  heart: heart(80) + heart(120) + `<path d="M92 101q8-4 16 0" fill="none" stroke="#2B1B12" stroke-width="3" stroke-linecap="round"/>`,
}
const none = { hat: 'none', glasses: 'none', neck: 'none', lashes: false, blush: 'pink' }
const items = [['hat', SA.OPT.hat], ['glasses', SA.OPT.glasses], ['neck', SA.OPT.neck]]
for (const [kind, list] of items) for (const [id] of list) {
  if (id === 'none') continue
  const s = SA.svg({ ...none, [kind]: id }, { only: 'acc' })
  const inner = kind === 'glasses' ? GLASSES[id] : s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/stroke-width="3\.5"([^>]*?) stroke-width="2\.4"/g, 'stroke-width="2.4"$1')
  writeFileSync(`${kind}-${id}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">${inner}</svg>\n`)
}
