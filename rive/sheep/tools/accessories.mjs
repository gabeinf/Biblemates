// Hats, glasses and neck items for the Sheep artboard (art: acc/*.rml, converted from the lab's sheepart.js by `rive svg`).
// Each slot is one Node frame under a bone (a bone child follows the bone rigidly) holding one Node per item. An item's opacity is bound to the
// slot's enum property through a converter group (enum -> index -> 1 at its own index, 0 elsewhere), so exactly one item shows.
import { readFileSync } from 'node:fs'

export const ACC_IDS = {
  hat: ['straw', 'headcloth', 'crown', 'party', 'beanie', 'halo', 'flowers', 'star'],
  glasses: ['round', 'sun', 'heart'],
  neck: ['scarf', 'bow', 'bell', 'bandana', 'wreath'],
}
// slot -> bone it rides on, the drawable it is drawn directly above
export const SLOT = { hat: { bone: 'Head', above: 'cap' }, glasses: { bone: 'Head', above: 'cap' }, neck: { bone: 'Body', above: 'body' } }
// Placement: lab point `lab` (post-shift lab units, sheepart.js 200 box) lands on sheep-space point `at`, lab units scaled by k.
// Tuned on the rendered sheep (checks/). Per item overrides go in the item's own entry.
export const PLACE = JSON.parse(readFileSync(new URL('../acc/place.json', import.meta.url), 'utf8'))

const frag = (slot, name) => readFileSync(new URL(`../acc/${slot}-${name}.rml`, import.meta.url), 'utf8').replace(/^<Artboard[^>]*>\n?/, '').replace(/<\/Artboard>\s*$/, '')

export const GIRL_SCALE = 0.94 // lab: uniform scale about the feet
export function makeAccessories({ id, ids, ind, f4, S, Tp, BONES, VM_ID, CX, GY }) {
  const vm = { enum: {}, prop: {}, lashes: id() }
  const enums = [], conv = []
  const toNum = id()
  conv.push(`<DataConverterToNumber name="ToNumber" id="${toNum}"/>`)
  for (const slot of Object.keys(ACC_IDS)) {
    vm.enum[slot] = id(); vm.prop[slot] = id(); vm.none ||= {}; vm.none[slot] = id()
    enums.push(`<DataEnumCustom name="${slot[0].toUpperCase() + slot.slice(1)}" id="${vm.enum[slot]}">\n    <DataEnumValue key="none" value="None" id="${vm.none[slot]}"/>\n${ACC_IDS[slot].map((n) => `    <DataEnumValue key="${n}" value="${n}" id="${id()}"/>`).join('\n')}\n</DataEnumCustom>`)
  }
  // 1 when the (numeric) input equals k, else 0 for integers: max(0, 1 - max(x - k, k - x))
  const indicator = (k) => {
    const g = id(), fm = id()
    conv.push(`<DataConverterFormula name="is ${k}" id="${fm}">\n    <FormulaTokenFunction functionType="1"/>\n    <FormulaTokenValue operationValue="0"/>\n    <FormulaTokenArgumentSeparator/>\n    <FormulaTokenValue operationValue="1"/>\n    <FormulaTokenOperation operationType="1"/>\n    <FormulaTokenFunction functionType="1"/>\n    <FormulaTokenInput/>\n    <FormulaTokenOperation operationType="1"/>\n    <FormulaTokenValue operationValue="${k}"/>\n    <FormulaTokenArgumentSeparator/>\n    <FormulaTokenValue operationValue="${k}"/>\n    <FormulaTokenOperation operationType="1"/>\n    <FormulaTokenInput/>\n    <FormulaTokenParenthesisClose/>\n    <FormulaTokenParenthesisClose/>\n</DataConverterFormula>`)
    conv.push(`<DataConverterGroup name="item ${k}" id="${g}">\n    <DataConverterGroupItem converterId="${toNum}"/>\n    <DataConverterGroupItem converterId="${fm}"/>\n</DataConverterGroup>`)
    return g
  }
  const lashBind = `<DataBindContext sourcePathIds="${VM_ID}-${vm.lashes}" propertyKey="18" converterId="${toNum}"/>`
  // `lashes` also selects the girl proportions: the whole sheep scales to GIRL_SCALE about its feet (CX, GY)
  const mapper = (from, to) => { const m = id(), g = id(); conv.push(`<DataConverterRangeMapper minInput="0" maxInput="1" minOutput="${f4(from)}" maxOutput="${f4(to)}" name="girl map" id="${m}"/>`, `<DataConverterGroup name="girl" id="${g}">\n    <DataConverterGroupItem converterId="${toNum}"/>\n    <DataConverterGroupItem converterId="${m}"/>\n</DataConverterGroup>`); return g }
  const sG = mapper(1, GIRL_SCALE), xG = mapper(0, CX * (1 - GIRL_SCALE)), yG = mapper(0, GY * (1 - GIRL_SCALE))
  const bind = (key, cv) => `    <DataBindContext sourcePathIds="${VM_ID}-${vm.lashes}" propertyKey="${key}" converterId="${cv}"/>\n`
  const girl = (inner) => `<Node name="Girl" id="${id()}">\n${bind(16, sG)}${bind(17, sG)}${bind(13, xG)}${bind(14, yG)}${ind(inner, 4)}</Node>\n`
  const slots = {}
  for (const slot of Object.keys(ACC_IDS)) {
    const { bone, above } = SLOT[slot], B = BONES[bone], [ox, oy] = Tp(B.origin)
    ids[`${slot}Rules`] = id(); ids[`${slot}Target`] = id()
    const items = ACC_IDS[slot].map((name, i) => {
      const t = { ...PLACE[slot]._, ...(PLACE[slot][name] || {}) }, [ax, ay] = Tp(t.at), ks = t.k * S
      const x = ax - ox - t.lab[0] * ks, y = ay - oy - t.lab[1] * ks
      return `<Node name="${slot}_${name}" x="${f4(x)}" y="${f4(y)}" scaleX="${f4(ks)}" scaleY="${f4(ks)}" opacity="0" id="${id()}">\n    <DataBindContext sourcePathIds="${VM_ID}-${vm.prop[slot]}" propertyKey="18" converterId="${indicator(i + 1)}"/>\n${ind(frag(slot, name), 4)}</Node>\n`
    }).join('')
    // frame = the bone's axes turned back to screen axes (Head points up at rest, rotation -pi/2)
    ids[`${slot}Pose`] = id()
    slots[slot] = { bone, above, xml: (aboveId) => `<Node name="${slot}Frame" rotation="${f4(-B.wa)}" id="${id()}">\n    <DrawRules drawTargetId="${ids[`${slot}Target`]}" name="Order" id="${ids[`${slot}Rules`]}">\n        <DrawTarget drawableId="${aboveId}" placementValue="before" name="Above ${above}" id="${ids[`${slot}Target`]}"/>\n    </DrawRules>\n    <Node name="${slot}Pose" id="${ids[`${slot}Pose`]}">\n${ind(items, 8)}    </Node>\n</Node>\n` }
  }
  return {
    slots, girl, lashBind, enums: enums.join('\n'), converters: conv.join('\n'),
    props: Object.keys(ACC_IDS).map((s) => `        <ViewModelPropertyEnumCustom enumId="${vm.enum[s]}" name="${s}" id="${vm.prop[s]}"/>`).join('\n') + `\n        <ViewModelPropertyBoolean name="lashes" id="${vm.lashes}"/>`,
    values: Object.keys(ACC_IDS).map((s) => `            <ViewModelInstanceEnum propertyValue="${vm.none[s]}" viewModelPropertyId="${vm.prop[s]}"/>`).join('\n') + `\n            <ViewModelInstanceBoolean propertyValue="false" viewModelPropertyId="${vm.lashes}"/>`,
  }
}
