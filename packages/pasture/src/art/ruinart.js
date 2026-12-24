import { PA } from './pa.js'
/* The valley before anyone came home: ruined barn, broken well, dead trees, dry pond, wood and stone. Extends PA. */
;(() => {
  const A = PA
  const K = '#4F3A2A'
  const ruinBarn =
    () => `<svg viewBox="0 0 150 150" width="150" height="150" aria-hidden="true"><ellipse cx="78" cy="142" rx="70" ry="7" fill="#1d2b10" opacity=".22"/>
 <path d="M26 142V84L40 60L52 66V142Z" fill="#8E7560" stroke="${K}" stroke-width="1.600"/><path d="M34 74V142M43 66V142" stroke="#735C49" stroke-width="1.600"/>
 <path d="M104 142V96L112 88L118 98L128 92V142Z" fill="#8E7560" stroke="${K}" stroke-width="1.600"/><path d="M112 96V142M120 98V142" stroke="#735C49" stroke-width="1.600"/>
 <path d="M52 142V108H104V142Z" fill="#2E2018"/><path d="M56 142Q62 122 78 126T104 142Z" fill="#6B5A44"/>
 <path d="M40 60L52 104" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M40 60L52 104" stroke="#9A8069" stroke-width="4.500" stroke-linecap="round"/>
 <g transform="rotate(16 88 98)"><path d="M44 92L60 74L118 84L126 102L52 108Z" fill="#6F6055" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M54 84L122 94M50 96L124 100M72 77L66 106M92 80L90 105M108 83L110 103" stroke="#574A41" stroke-width="1.500"/><path d="M76 88L88 86L92 96L80 98Z" fill="#2E2018"/></g>
 <g stroke="${K}" stroke-width="1.500" fill="#A58A70"><rect x="8" y="128" width="42" height="6" rx="1.500" transform="rotate(-14 29 131)"/><rect x="96" y="132" width="46" height="6" rx="1.500" transform="rotate(9 119 135)"/><rect x="56" y="134" width="38" height="5.500" rx="1.500" transform="rotate(-5 75 137)"/><rect x="60" y="104" width="50" height="6" rx="1.500" transform="rotate(38 85 107)"/></g>
 <path d="M30 142q3-12 0-18M34 142q1-8 6-12M122 142q-2-10 2-15M127 142q3-8 8-9" stroke="#9A8A55" stroke-width="2" fill="none" stroke-linecap="round"/>
 <g transform="translate(22 100)"><path d="M0-8V0" stroke="${K}" stroke-width="2"/><rect x="-5.500" y="0" width="11" height="13" rx="2.500" fill="#FFD66B" stroke="${K}" stroke-width="1.800"/><path d="M-6.500 0H6.500" stroke="${K}" stroke-width="2.600" stroke-linecap="round"/></g></svg>`
  const ruinWell = () =>
    `<svg viewBox="0 0 62 78" width="62" height="78" aria-hidden="true"><ellipse cx="33" cy="72" rx="28" ry="5" fill="#1d2b10" opacity=".2"/><path d="M12 50V26" stroke="#75604C" stroke-width="4.500" stroke-linecap="round"/><path d="M46 60L58 34" stroke="#75604C" stroke-width="4.500" stroke-linecap="round"/><path d="M8 50Q14 44 24 46L28 50L36 45Q50 44 54 52L52 56Q31 62 8 50Z" fill="#7E8588"/><ellipse cx="30" cy="51" rx="17" ry="4.500" fill="#2C2A28"/><path d="M8 50V66Q31 78 54 66V56L46 60L42 53L34 60L24 54L18 58Z" fill="#9EA4A6" stroke="#5F676B" stroke-width="1.700" stroke-linejoin="round"/><path d="M12 62Q31 71 50 62M22 60V68M38 62V71M30 66V73" stroke="#747D81" stroke-width="1.500" fill="none"/><g fill="#A9AFB1" stroke="#5F676B" stroke-width="1.400"><path d="M2 72l4-6 7 1 2 6-6 3z"/><path d="M50 74l3-5 6 1 1 5-5 2z"/></g><path d="M8 40L40 30L42 36L12 47Z" fill="#8C5243" stroke="#5B3126" stroke-width="1.600" stroke-linejoin="round" transform="rotate(8 25 38)"/></svg>`
  const deadTree = (k = 0) =>
    `<svg width="42" height="58" viewBox="0 0 42 58" aria-hidden="true"><ellipse cx="22" cy="54" rx="14" ry="3" fill="#0002"/><g ${k % 2 ? 'transform="translate(42 0) scale(-1 1)"' : ''}><path d="M17 54C18 44 17 38 18 30L8 18L11 17L18 24L17 8L20 7L22 22L31 11L33 13L24 28L25 34L35 28L36 31L25 40C25 46 26 50 28 54Z" fill="#8D7A68" stroke="${K}" stroke-width="1.700" stroke-linejoin="round"/><path d="M21 50V36M8 18L4 14M33 13L37 9M35 28L40 27M17 8L14 4" stroke="${K}" stroke-width="1.600" stroke-linecap="round" fill="none"/></g></svg>`
  const M = {
    wood: '<ellipse cx="20" cy="33" rx="16" ry="3" fill="#0002"/><g stroke="#5E3E22" stroke-width="1.800"><rect x="5" y="20" width="28" height="11" rx="5.500" fill="#A9713F"/><rect x="9" y="9" width="27" height="11" rx="5.500" fill="#B87F4A"/><ellipse cx="10" cy="25.500" rx="4.500" ry="5.500" fill="#EBCB9C"/><ellipse cx="14" cy="14.500" rx="4.500" ry="5.500" fill="#EBCB9C"/><ellipse cx="10" cy="25.500" rx="1.700" ry="2.200" fill="none" stroke="#B98A54" stroke-width="1.200"/><ellipse cx="14" cy="14.500" rx="1.700" ry="2.200" fill="none" stroke="#B98A54" stroke-width="1.200"/></g>',
    stone:
      '<ellipse cx="20" cy="33" rx="16" ry="3" fill="#0002"/><g stroke="#616B6E" stroke-width="1.800" stroke-linejoin="round"><path d="M4 31L6 21L14 17L21 22L22 31Z" fill="#A9B1B3"/><path d="M18 31L20 19L29 15L36 22L36 31Z" fill="#C0C7C9"/><path d="M12 19L16 9L25 8L28 16L20 20Z" fill="#D2D8D9"/></g><path d="M17 12l6-1M24 20l5-2" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>',
  }
  const mat = (k, w = 28) =>
    `<svg class="pa" width="${w}" height="${w}" viewBox="0 0 40 40" aria-hidden="true">${M[k]}</svg>`
  const dryPond = () =>
    `<svg width="150" height="64" viewBox="0 0 150 64" aria-hidden="true"><path d="M12 36C6 14 40 4 74 6S146 12 142 36 110 60 74 60 18 56 12 36Z" fill="#A6936A"/><path d="M20 35C16 18 46 11 74 12S136 18 133 35 106 53 74 53 25 50 20 35Z" fill="#8F7C57"/><path d="M34 24l12 8-4 12M46 32l16-4 8 9-6 12M70 37l14-6 14 8 14-6M84 31l-4-14M98 39l-4 11M112 33l8 8" stroke="#6F5F41" stroke-width="1.600" fill="none" stroke-linejoin="round"/></svg>`
  Object.assign(A, { ruinBarn, ruinWell, deadTree, mat, dryPond })
})()
