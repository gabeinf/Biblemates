// writes apps/mobile/src/lib/sheep-accessory-art.ts: the lab's accessory SVG (200 box, hat shifted -22, neck -10) per id, for the item pictures in SheepCreator
import { readFileSync, writeFileSync } from 'node:fs'
import vm from 'node:vm'
const src = readFileSync(process.env.HOME + '/Downloads/custom-sheep-t3/lab-source/sheepart.js', 'utf8')
const ctx = { document: { createElement: () => ({ firstChild: {}, set textContent(v) {} }), body: { appendChild() {} }, head: { appendChild() {} } }, window: {}, console, setTimeout }
vm.createContext(ctx); vm.runInContext(src.replace(/^const SA=/m, 'var SA='), ctx)
const SA = ctx.SA, none = { hat: 'none', glasses: 'none', neck: 'none', lashes: false, blush: 'pink' }
const out = {}
for (const kind of ['hat', 'glasses', 'neck']) { out[kind] = {}
  for (const [id] of SA.OPT[kind]) { if (id === 'none') continue
    out[kind][id] = SA.svg({ ...none, [kind]: id }, { only: 'acc' }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/<g transform="translate\(0 -\d+\)"><\/g>/g, '').replace(/stroke-width="3\.5"([^>]*?) stroke-width="2\.4"/g, 'stroke-width="2.4"$1') } }
writeFileSync(process.argv[2], `// Generated from the design lab's sheepart.js (hat, glasses, neck art in its 200x200 box). Do not edit by hand.\nexport const ACCESSORY_SVG: Record<'hat' | 'glasses' | 'neck', Record<string, string>> = ${JSON.stringify(out, null, 2)}\n`)
