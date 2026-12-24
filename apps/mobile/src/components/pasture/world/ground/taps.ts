/** What a tap on the town or on a building at home does. */
import { DAYS_TO_BUILD, PA } from '@biblemates/pasture'
import { farm, run, say, setUi, shut, travel, ui } from '../../store'
import { KEEPERS, mornings, spots, type Target, townOf, under } from './town'

export function tapGround(x: number, y: number): boolean {
  const spot = under(spots(townOf(farm())), x, y)
  return !!spot && open(spot.target)
}

/** Does what that place does. False while the farm is being built on. */
export function open(target: Target): boolean {
  if (ui().build) return false
  const f = farm(),
    { st } = f
  if (target === 'gate') travel(ui().place === 'farm' ? 'town' : 'farm')
  else if (target === 'home')
    setUi(st.barn ? { room: 'house' } : { sheet: { k: 'rebuild', what: 'barn' } })
  else if (target === 'box')
    setUi(st.report ? { scene: { k: 'morning' } } : { sheet: { k: 'box' } })
  else if (target === 'well') {
    if (st.wellok) run((f) => f.drawWater())
    else setUi({ sheet: { k: 'rebuild', what: 'well' } })
  } else if (typeof target === 'object') {
    const b = st.bl[target.building]
    if (b.k !== 'coop') say(`${PA.D[b.k].name}. ${PA.D[b.k].tip}.`)
    else if (!b.done) say(`Noa: “${mornings(b.d)}. Do not lean on anything.”`, 4200)
    else setUi({ room: 'coop' })
  } else {
    const working = target === 'carp' ? st.bl.find((b) => !b.done) : undefined
    if (working) {
      const d = st.day + DAYS_TO_BUILD - working.d
      say(
        `A note on the door: “Working at your farm. Back ${f.seasonName(d)} ${f.dayOfSeason(d)}. Noa”`,
        5000,
      )
    } else if (shut() && st.g >= 99)
      say(`Closed for the night. ${KEEPERS[target][1]} opens at 6 AM.`, 4200)
    else {
      run((f) => void (f.st.seen[target] = 1))
      setUi({ sheet: { k: 'shop', shop: target } })
    }
  }
  return true
}
