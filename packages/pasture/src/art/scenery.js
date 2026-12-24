/** Small scenery and the walking sheep, drawn from their ground point. */
export const scenery = {
  tuft: (x, y, s, c) =>
    `<path d="M${x - 5 * s} ${y}l${2 * s}-${9 * s}l${2 * s} ${6 * s}l${2 * s}-${11 * s}l${2 * s} ${10 * s}l${2 * s}-${7 * s}l${1.5 * s} ${11 * s}z" fill="${c}"/>`,
  U: (x, y, s, b) => `<g transform="translate(${x} ${y}) scale(${s})">${b}</g>`,
  tree(x, y, s = 1, a = '#4E9E3A', b = '#6DBB4A') {
    return scenery.U(
      x,
      y,
      s,
      `<ellipse cy="1" rx="24" ry="6" fill="#0002"/><path d="M-4 0L-3 -30H3L4 0z" fill="#7A5434"/><circle cy="-46" r="22" fill="${a}"/><circle cx="-16" cy="-34" r="16" fill="${a}"/><circle cx="16" cy="-34" r="16" fill="${a}"/><circle cx="-6" cy="-54" r="11" fill="${b}"/><circle cx="12" cy="-44" r="7" fill="${b}"/>`,
    )
  },
  hay(x, y, s = 1) {
    return scenery.U(
      x,
      y,
      s,
      `<ellipse cy="1" rx="17" ry="4" fill="#0002"/><rect x="-14" y="-18" width="28" height="18" rx="8" fill="#E6C25E"/><ellipse cx="-14" cy="-9" rx="4" ry="9" fill="#F0D57F" stroke="#C99E3A" stroke-width="1.200"/><path d="M-6-14v10M2-14v10M9-14v10" stroke="#C99E3A" stroke-width="1.200"/>`,
    )
  },
  WOOL: [
    ['#FFF8E8', '#EAE0C6', '#C98F68'],
    ['#6F6A66', '#55504C', '#3A3430'],
    ['#F4DB93', '#E2C26E', '#C98F68'],
    ['#C3BFB8', '#A7A39B', '#8A6F5A'],
    ['#DDB78E', '#C79A6E', '#B07A58'],
  ],
  qsvg(s) {
    const [w, sh, fc] = this.WOOL[s || 0],
      leg = '#5A4636',
      acc =
        {
          2: `<g stroke="#fff" stroke-width=".6"><circle cx="31" cy="8.600" r="2" fill="#F27F9B"/><circle cx="34.500" cy="8" r="2" fill="#F5C842"/><circle cx="37.500" cy="9.600" r="1.800" fill="#fff"/></g>`,
          3: `<path d="M27.500 17Q31 21 34.500 17" stroke="#B3412F" stroke-width="1.400" fill="none"/><circle cx="31" cy="20" r="1.700" fill="#F5C842" stroke="#B88B15" stroke-width=".4"/>`,
          4: `<path d="M25 15Q29 21 33 15V18Q29 24 25 18Z" fill="#D9534A"/>`,
        }[s] || ''
    return `<svg class="q" viewBox="0 0 44 34" aria-hidden="true"><ellipse cx="21" cy="31.500" rx="15" ry="2.800" fill="#0003"/>
  <g class="lg b" style="transform-origin:12px 22px"><rect x="10.500" y="22" width="3" height="9" rx="1.400" fill="${leg}"/></g>
  <g class="lg a" style="transform-origin:17px 22px"><rect x="15.500" y="22" width="3" height="9" rx="1.400" fill="${leg}"/></g>
  <g class="lg a" style="transform-origin:27px 22px"><rect x="25.500" y="22" width="3" height="9" rx="1.400" fill="${leg}"/></g>
  <g class="lg b" style="transform-origin:31px 22px"><rect x="29.500" y="22" width="3" height="9" rx="1.400" fill="${leg}"/></g>
  <g class="bd"><circle cx="6.500" cy="15" r="3.600" fill="${w}"/><ellipse cx="19" cy="17" rx="14" ry="9.500" fill="${sh}"/><circle cx="10" cy="12.500" r="6.200" fill="${w}"/><circle cx="18" cy="10.500" r="6.800" fill="${w}"/><circle cx="26" cy="12.500" r="6.200" fill="${w}"/><circle cx="13" cy="19" r="6" fill="${w}"/><circle cx="23" cy="19.500" r="6" fill="${w}"/>
  <g class="hd" style="transform-origin:29px 16px"><ellipse cx="29.500" cy="14.500" rx="3.600" ry="2.300" fill="${fc}" transform="rotate(32 29.500 14.500)"/><ellipse cx="35" cy="16.800" rx="6.600" ry="6.200" fill="${fc}"/><circle cx="31.500" cy="10.600" r="3.300" fill="${w}"/><circle cx="35" cy="9.600" r="3.700" fill="${w}"/><circle cx="38.500" cy="11" r="2.800" fill="${w}"/><circle cx="36.600" cy="16" r="1.750" fill="#2A1F1A"/><circle cx="37.100" cy="15.400" r=".65" fill="#fff"/><ellipse cx="33.200" cy="19.500" rx="1.700" ry="1.100" fill="#F28B8B" opacity=".6"/><ellipse cx="40" cy="18.600" rx="1.100" ry=".8" fill="#3A2A22"/><path d="M38.400 20.600Q39.700 21.500 40.800 20.500" stroke="#3A2A22" stroke-width=".5" fill="none" stroke-linecap="round"/>${acc}</g></g></svg>`
  },
  cottage(x, y, s, i) {
    const roof = ['#E2B955', '#D98B5A', '#E2B955', '#C9704A'][i % 4],
      shut = ['#6FA58E', '#7FA8CC', '#C98B6A', '#6FA58E'][i % 4],
      wall = ['#F4ECD8', '#F0E4CC', '#F4ECD8', '#EFE2C8'][i % 4]
    return this.U(
      x,
      y,
      s,
      `<ellipse cx="9" cy="1" rx="46" ry="8" fill="#1d3b10" opacity=".2"/>
  <rect x="-31" y="-10" width="62" height="10" rx="2" fill="#B9B09A"/><g stroke="#A79E88" stroke-width="1"><path d="M-20-10V0M-8-10V0M6-10V0M19-10V0"/></g>
  <rect x="-29" y="-46" width="58" height="37" fill="${wall}"/><rect x="14" y="-46" width="15" height="37" fill="#00000012"/><rect x="-29" y="-46" width="58" height="3" fill="#0000000d"/>
  <path d="M-10 -9V-26a10 10 0 0 1 20 0V-9z" fill="#8A5A36"/><path d="M0-34V-9M-10-24H10" stroke="#6F4527" stroke-width="1.200" opacity=".6"/><circle cx="5" cy="-20" r="1.400" fill="#F0D48A"/>
  <rect x="-13" y="-9" width="26" height="4" rx="1.500" fill="#CFC6AE"/>
  <g><rect x="-26" y="-36" width="11" height="12" fill="#8DB7D4" stroke="#fff" stroke-width="1.500"/><path d="M-20.500-36V-24M-26-30H-15" stroke="#fff" stroke-width="1"/><rect x="-29" y="-36" width="3.400" height="12" fill="${shut}"/><rect x="-15" y="-36" width="3.400" height="12" fill="${shut}"/><rect x="-27" y="-23" width="14" height="4" rx="1" fill="#8E6A43"/><g fill="#F27F9B"><circle cx="-24" cy="-24.500" r="1.800"/><circle cx="-19" cy="-25" r="1.800" fill="#F5C842"/><circle cx="-14.500" cy="-24.500" r="1.800"/></g></g>
  <g><rect x="15" y="-36" width="11" height="12" fill="#8DB7D4" stroke="#fff" stroke-width="1.500"/><path d="M20.500-36V-24M15-30H26" stroke="#fff" stroke-width="1"/><rect x="12" y="-36" width="3.400" height="12" fill="${shut}"/><rect x="26" y="-36" width="3.400" height="12" fill="${shut}"/><rect x="13" y="-23" width="14" height="4" rx="1" fill="#8E6A43"/><g><circle cx="16" cy="-24.500" r="1.800" fill="#fff"/><circle cx="20.500" cy="-25" r="1.800" fill="#F27F9B"/><circle cx="25" cy="-24.500" r="1.800" fill="#F5C842"/></g></g>
  <rect x="17" y="-82" width="9" height="22" fill="#CFC6AE"/><rect x="15" y="-84" width="13" height="4" rx="1" fill="#B9B09A"/>
  <path d="M-40-42L-26-78H26L40-42Z" fill="${roof}"/><path d="M-40-42L-26-78H-14L-26-42z" fill="#fff" opacity=".12"/><path d="M14-78H26L40-42H26z" fill="#000" opacity=".1"/><path d="M-40-42H40V-38H-40z" fill="#000" opacity=".14"/>
  <g stroke="#000" stroke-opacity=".14" stroke-width="1.200" fill="none"><path d="M-34-52H34M-30-62H30M-27-71H27"/></g><rect x="-27" y="-80" width="54" height="4" rx="2" fill="#000" opacity=".16"/>`,
    )
  },
  lamp(x, y, s = 1) {
    return this.U(
      x,
      y,
      s,
      `<ellipse cx="3" cy="1" rx="8" ry="2.500" fill="#1d3b10" opacity=".2"/><rect x="-1.500" y="-38" width="3" height="38" rx="1.500" fill="#4E4A44"/><circle cy="-42" r="9" fill="#FFE49A" opacity=".35"/><rect x="-4.500" y="-48" width="9" height="12" rx="2.500" fill="#FFE9A8" stroke="#4E4A44" stroke-width="1.800"/><path d="M-6-49H6L0-54Z" fill="#4E4A44"/>`,
    )
  },
}
