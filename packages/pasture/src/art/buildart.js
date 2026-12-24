import { PA } from './pa.js'
/* Noa the beaver, her workshop, the coop (outside, being built, inside), eggs and hens. Extends PA. */
;(() => {
  const A = PA,
    INK = '#2B1B12',
    I = `stroke="${INK}" stroke-width="3.600" stroke-linejoin="round" stroke-linecap="round"`,
    K = '#5A3322',
    L = `stroke="${K}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round"`
  /* ---- Noa, close up: Barnaby's 200 box, ink and states ---- */
  A.portrait.beav = ({ cls = '' } = {}) => {
    const F = '#A9713F',
      D = '#7E4F2A',
      P = '#F1DCBB',
      eye = (x) =>
        `<ellipse cx="${x}" cy="90" rx="13" ry="12.500" fill="#C9935D"/><g class="bn-eye"><ellipse cx="${x}" cy="91" rx="6" ry="8" fill="${INK}"/><circle cx="${x + 2}" cy="87.500" r="2.300" fill="#fff"/><circle cx="${x - 2}" cy="94.500" r="1.100" fill="#fff" opacity=".7"/></g><path class="bn-smile" d="M${x - 7} 93q7-9 14 0" fill="none" stroke="${INK}" stroke-width="3.600" stroke-linecap="round"/><path d="M${x - 7} ${x < 100 ? 75 : 73}q7-4 14 ${x < 100 ? -2 : 2}" fill="none" stroke="${D}" stroke-width="3" stroke-linecap="round"/>`
    return `<svg class="bn ${cls}" viewBox="0 0 200 200" aria-hidden="true"><ellipse cx="100" cy="190" rx="54" ry="7" fill="#0003"/><g class="bn-tail"><path d="M138 172C150 176 172 172 180 150 186 130 172 120 160 128 148 138 146 152 136 158Z" fill="${D}" ${I}/><path d="M150 164l22-26M160 168l18-20M148 152l14-18" stroke="#5B3820" stroke-width="2.600" stroke-linecap="round"/></g>
 <g class="bn-body"><path d="M58 150C56 124 74 114 100 114S144 124 142 150C141 172 130 182 100 182S59 172 58 150Z" fill="${F}" ${I}/><path d="M72 132Q100 144 128 132L132 172Q100 184 68 172Z" fill="#4E8E86" ${I}/><path d="M84 154H116V168Q100 173 84 168Z" fill="#6DB0A6" ${I}/><path d="M92 156V144M104 156V141M104 141l5 3" stroke="#E9CFA0" stroke-width="4" stroke-linecap="round"/><path d="M66 176V188H90V176M110 176V188H134V176" fill="${D}" ${I}/></g>
 <g class="bn-head"><g class="bn-ear l"><circle cx="60" cy="58" r="13" fill="${F}" ${I}/><circle cx="60" cy="59" r="6" fill="#E9B7A8"/></g><g class="bn-ear r"><circle cx="140" cy="58" r="13" fill="${F}" ${I}/><circle cx="140" cy="59" r="6" fill="#E9B7A8"/></g>
 <path d="M100 44C138 44 152 68 150 94C148 124 126 138 100 138S52 124 50 94C48 68 62 44 100 44Z" fill="${F}" ${I}/>${eye(77)}${eye(123)}<ellipse cx="60" cy="107" rx="7.500" ry="5" fill="#EE8F86" opacity=".6"/><ellipse cx="140" cy="107" rx="7.500" ry="5" fill="#EE8F86" opacity=".6"/>
 <path d="M100 101C122 101 134 108 134 118S118 134 100 134 66 128 66 118 78 101 100 101Z" fill="${P}" ${I}/><path d="M90 102Q100 96 110 102 109 111 100 112 91 111 90 102Z" fill="#3B2116" ${I}/><path d="M84 119q16 7 32 0" fill="none" ${I}/><path d="M92 121H108V132Q100 135 92 132Z" fill="#fff" ${I}/><path d="M100 122V132" stroke="${INK}" stroke-width="2"/>
 <path d="M54 72Q60 42 100 40T146 72Q100 54 54 72Z" fill="#D9584A" ${I}/><path d="M66 58q6-6 14-8M96 47q8-1 15 1" stroke="#F3A79E" stroke-width="3.600" stroke-linecap="round" fill="none"/><path d="M144 66l12 8-8 5-6-8" fill="#D9584A" ${I}/><path d="M40 78L66 66" stroke="#F2B632" stroke-width="7" stroke-linecap="round"/><path d="M36 80l6-3" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></g></svg>`
  }
  A.keeper.carp = (o) => A.portrait.beav(o)
  /* in the field, pasture view, with a hammer that swings */
  A.critter.beav = () =>
    `<svg class="q" viewBox="0 0 44 36" aria-hidden="true"><ellipse cx="22" cy="33" rx="13" ry="2.400" fill="#0003"/><path d="M10 24Q0 24 2 31 9 33 14 28Z" fill="#7E4F2A" stroke="#4A3626" stroke-width="1.400"/><g class="bd"><path d="M12 32Q8 14 21 13T31 32Z" fill="#A9713F" stroke="#4A3626" stroke-width="1.500" stroke-linejoin="round"/><path d="M15 32Q14 21 21 20T28 32Z" fill="#4E8E86"/><g class="hd"><circle cx="17" cy="5" r="2.500" fill="#A9713F" stroke="#4A3626" stroke-width="1.200"/><circle cx="24" cy="11" r="8" fill="#A9713F" stroke="#4A3626" stroke-width="1.500"/><path d="M16.500 8Q19 2 26 3T32 8Q24 5 16.500 8Z" fill="#D9584A" stroke="#4A3626" stroke-width="1.200"/><circle cx="26.500" cy="10.500" r="1.200" fill="#2B1B12"/><path d="M29 12q4 0 4 2.500t-5 2.500z" fill="#F1DCBB" stroke="#4A3626" stroke-width="1"/><path d="M30 17h2.500v2.500H30z" fill="#fff" stroke="#4A3626" stroke-width=".8"/></g><g class="hmr"><path d="M28 24L37 17" stroke="#C98E52" stroke-width="2.400" stroke-linecap="round"/><path d="M34 13l6 6-3 3-6-6z" fill="#8F989F" stroke="#4A3626" stroke-width="1.200"/></g></g></svg>`
  /* hen coats. Same drawing in every size and view */
  A.HENC = {
    white: ['#FFF5E3', '#EBD6B2'],
    ginger: ['#E6A766', '#C98545'],
    gray: ['#CFCBC8', '#ABA6A2'],
    brown: ['#A9683F', '#864D2B'],
  }
  const coat = (s, n, a, b) => {
    const [x, y] = A.HENC[n] || A.HENC.white
    return s.split(a).join(x).split(b).join(y)
  }
  A.hen9 = (n) => coat(A.critter.hen(), n, '#FFF8EC', '#D9C9AC')
  const hp = A.portrait.hen
  A.henP = (n, o) => coat(hp(o), n, '#FFF5E3', '#EBD6B2')
  A.egg = (w = 26) =>
    `<svg width="${w}" height="${w}" viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="34" rx="10" ry="2.500" fill="#0002"/><path d="M20 6C27 6 32 17 32 24A12 10.500 0 0 1 8 24C8 17 13 6 20 6Z" fill="#FFF3DF" stroke="#A9885A" stroke-width="1.800"/><path d="M14 15q2-4 5-5" stroke="#fff" stroke-width="2.600" stroke-linecap="round" fill="none"/></svg>`
  /* ---- the workshop in town, 100 x 104, ground y 96 ---- */
  const shop = () =>
    `<ellipse cx="52" cy="96" rx="47" ry="5" fill="#1d3b10" opacity=".22"/><path d="M12 96V46H88V96Z" fill="#C48D55" stroke="#6F4524" stroke-width="1.800"/><g stroke="#8E5D31" stroke-width="1.800">${[54, 62, 70, 78, 86].map((y) => `<path d="M12 ${y}H88"/>`).join('')}</g><g fill="#D9A86B" stroke="#6F4524" stroke-width="1.400">${[50, 58, 66, 74, 82, 91].map((y) => `<circle cx="11" cy="${y}" r="4"/><circle cx="89" cy="${y}" r="4"/>`).join('')}</g><path d="M2 50L18 16H82L98 50Z" fill="#5E8F5A" stroke="#35572F" stroke-width="1.800" stroke-linejoin="round"/><path d="M8 40H92M14 29H86M30 16v13M54 16v13M74 16v13M22 29v11M44 29v11M66 29v11M84 29v11M14 40v10M34 40v10M56 40v10M78 40v10" stroke="#4A7546" stroke-width="1.500"/><path d="M28 96V62H60V96Z" fill="#4A2B1C" stroke="#6F4524" stroke-width="2"/><path d="M44 62V96" stroke="#6F4524" stroke-width="1.500"/><path d="M28 62H44V96H28Z" fill="#8E5D31"/><path d="M30 65l12 28M42 65L30 93" stroke="#C98E52" stroke-width="2"/><rect x="66" y="60" width="16" height="14" rx="1.500" fill="#FFE6A6" stroke="#6F4524" stroke-width="1.800"/><path d="M74 60v14M66 67h16" stroke="#6F4524" stroke-width="1.300"/><g><path d="M64 90H92M66 84H90M69 78H87" stroke="#6F4524" stroke-width="7" stroke-linecap="round"/><path d="M64 90H92M66 84H90M69 78H87" stroke="#E0B377" stroke-width="4" stroke-linecap="round"/></g><path d="M4 96l8-20 8 20M7 88h10" stroke="#8E5D31" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M2 76h20" stroke="#D9A86B" stroke-width="4" stroke-linecap="round"/>`
  const fr0 = A.front
  A.front = (k) =>
    k === 'carp'
      ? `<svg width="100" height="104" viewBox="0 0 100 104" aria-hidden="true">${shop()}</svg>`
      : fr0(k)
  const sg0 = A.sign
  A.sign = (k, fresh, slips) =>
    k === 'carp'
      ? `<span class="sg9 carp ${fresh ? 'new' : ''}"><svg width="46" height="39" viewBox="-2 -6 72 62" aria-hidden="true"><path d="M16-6V6M52-6V6" stroke="#5A3322" stroke-width="3"/><path d="M4 6L64 2 67 34 2 38Z" fill="#0003" transform="translate(0 3)"/><path d="M4 6L64 2 67 34 2 38Z" fill="#CFE3B8" stroke="#5A3322" stroke-width="2.600" stroke-linejoin="round"/><path d="M12 26L46 12 52 20 16 32Z" fill="#E8EDF2" stroke="#38465A" stroke-width="1.800" stroke-linejoin="round"/><path d="M16 32l4-4 3 2 4-4 3 2 4-4 3 2 4-4 3 1" stroke="#38465A" stroke-width="1.600" fill="none"/><path d="M45 11q9-6 13 1t-6 10z" fill="#C98E52" stroke="#5A3322" stroke-width="1.800" stroke-linejoin="round"/></svg>${fresh ? '<i></i>' : ''}</span>`
      : sg0(k, fresh, slips)
  /* ---- the coop. Footprint 4 x 3 tiles (112 x 66), drawing 112 x 112, ground y 108 ---- */
  A.COOP = { w: 4, h: 3 }
  A.coop = ({
    sea = 0,
  } = {}) => `<svg width="112" height="112" viewBox="0 0 112 112" style="overflow:visible" aria-hidden="true"><ellipse cx="58" cy="106" rx="56" ry="6" fill="#1d3b10" opacity=".2"/><path d="M14 98V104M50 98V104M96 98V104" stroke="#6F4524" stroke-width="5" stroke-linecap="round"/><path d="M10 100V52H102V100Z" fill="#E3B878" ${L}/><g stroke="#B98347" stroke-width="1.400"><path d="M10 62H102M10 72H102M10 82H102M10 91H102"/></g><path d="M2 56L24 16H88L110 56Z" fill="#3F8F86" ${L}/><path d="M9 45H103M15 35H97M20 25H92" stroke="#2F6F68" stroke-width="1.500"/><path d="M36 16v9M58 16v9M78 16v9M28 25v10M50 25v10M70 25v10M88 25v10M22 35v10M42 35v10M64 35v10M86 35v10M16 45v11M36 45v11M58 45v11M80 45v11" stroke="#2F6F68" stroke-width="1.300"/><path d="M22 17H90" stroke="#6DB0A6" stroke-width="3.500" stroke-linecap="round"/>${sea === 3 ? '<path d="M4 53L24 15H88L108 53Q96 46 84 51T60 49 34 51 4 53Z" fill="#fff" opacity=".9"/>' : ''}
 <circle cx="56" cy="40" r="8.500" fill="#4A2B1C" ${L}/><path d="M48.500 42Q56 36 63.500 42A8.500 8.500 0 0 1 48.500 42Z" fill="#E8C063"/><path d="M20 100V78Q20 68 31 68T42 78V100Z" fill="#4A2B1C" ${L}/><path d="M20 96L8 110H26L42 98Z" fill="#C98E52" ${L}/><path d="M16 103h17M12 107h14" stroke="#6F4524" stroke-width="1.500"/><rect x="58" y="66" width="34" height="20" rx="2" fill="#FFE6A6" ${L}/><g stroke="#8E5D31" stroke-width="1.200"><path d="M66 66V86M75 66V86M84 66V86M58 76H92"/></g><path d="M56 88H94V94H56Z" fill="#8E5D31" ${L}/>${[62, 71, 80, 89].map((x, i) => `<circle cx="${x}" cy="87" r="3" fill="${['#F27F9B', '#F5C842', '#fff', '#9A86EA'][i]}"/>`).join('')}</svg>`
  /* stages while Noa works: 0 marked out, 1 frame, 2 walls */
  A.coopSite = (
    d,
  ) => `<svg width="112" height="112" viewBox="0 0 112 112" style="overflow:visible" aria-hidden="true"><path d="M4 46H108V106H4Z" fill="#B98F5E" opacity=".75"/><g stroke="#9A7345" stroke-width="1.500" stroke-linecap="round"><path d="M14 60h9M40 70h11M74 58h9M88 88h9M26 92h8M60 98h10"/></g>${d > 0 ? `<path d="M10 100V54M102 100V54M40 100V54M72 100V54" stroke="#6F4524" stroke-width="7"/><path d="M10 100V54M102 100V54M40 100V54M72 100V54" stroke="#E0B377" stroke-width="4"/><path d="M8 54H104" stroke="#6F4524" stroke-width="7"/><path d="M8 54H104" stroke="#E0B377" stroke-width="4"/>` : ''}${d > 1 ? `<path d="M12 100V62H100V100Z" fill="#E3B878" ${L}/><path d="M12 71H100M12 81H100M12 91H100" stroke="#B98347" stroke-width="1.400"/><path d="M20 100V78Q20 68 31 68T42 78V100Z" fill="#4A2B1C" ${L}/><path d="M6 56L26 18H86L106 56M26 18V54M46 18V54M66 18V54M86 18V54M16 37H96" stroke="#6F4524" stroke-width="5.500" fill="none"/><path d="M6 56L26 18H86L106 56M26 18V54M46 18V54M66 18V54M86 18V54M16 37H96" stroke="#E0B377" stroke-width="3" fill="none"/>` : ''}
 <g stroke="#6F4524" stroke-width="1.500"><path d="M4 46L108 46 108 106 4 106Z" fill="none" stroke="#F3E3C2" stroke-width="1.800" stroke-dasharray="5 3"/>${[
   [4, 46],
   [108, 46],
   [108, 106],
   [4, 106],
 ]
   .map(([x, y]) => `<path d="M${x - 2.5} ${y - 9}h5v13l-2.500 4-2.500-4z" fill="#D9584A"/>`)
   .join(
     '',
   )}</g><g transform="translate(74 88)"><path d="M0 14H34M2 8H32M5 2H29" stroke="#6F4524" stroke-width="6.500" stroke-linecap="round"/><path d="M0 14H34M2 8H32M5 2H29" stroke="#E0B377" stroke-width="3.800" stroke-linecap="round"/></g></svg>`
  /* ---- inside the coop: pieces ---- */
  Object.assign(A.BP, {
    hnest: (egg, on) =>
      `<svg width="46" height="44" viewBox="0 0 46 44" style="overflow:visible;display:block" aria-hidden="true"><ellipse cx="23" cy="42" rx="25" ry="3.500" fill="#0003"/><path d="M1 0H45V41H1Z" fill="#8E5D31" ${L}/><path d="M-1 -4H47V4H-1Z" fill="#C98E52" ${L}/><rect x="6" y="8" width="34" height="23" rx="2" fill="#4A2B1C" ${L}/><g class="ns9"><path d="M7.500 31V22Q23 12 38.500 22V31Z" fill="#E8C063" stroke="#A9782A" stroke-width="1.300"/><path d="M12 25q5-4 10-3M23 27q6-3 11 0" stroke="#B98A34" stroke-width="1.300" fill="none" stroke-linecap="round"/></g>${egg ? '<g class="eg9" transform="translate(16 12)"><path d="M7 0C11 0 14 7 14 11A7 6 0 0 1 0 11C0 7 3 0 7 0Z" fill="#FFF3DF" stroke="#A9885A" stroke-width="1.400"/><path d="M4 6q1-3 3-3.500" stroke="#fff" stroke-width="1.700" stroke-linecap="round" fill="none"/></g>' : ''}<path d="M3 31H43V39H3Z" fill="#C98E52" ${L}/><rect x="13" y="32.500" width="20" height="5" rx="1" fill="${on ? '#FFF3DF' : '#E0C08C'}"/></svg>`,
    trough: (k) =>
      `<svg width="128" height="34" viewBox="0 0 128 34" style="overflow:visible;display:block" aria-hidden="true"><ellipse cx="64" cy="31" rx="64" ry="4" fill="#0003"/><path d="M8 12L0 30M120 12L128 30" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M4 8H124L118 28H10Z" fill="#B87C46" ${L}/><path d="M4 8H124L122 14H6Z" fill="#5B3521" ${L}/>${k ? `<path d="M10 11Q${20} ${6 - k * 2} 40 8T70 ${7 - k}T118 11L116 13.500H12Z" fill="#F0CB6A" stroke="#B98A34" stroke-width="1.200"/><g fill="#C98E2E"><circle cx="30" cy="9" r="1"/><circle cx="48" cy="10" r="1"/><circle cx="66" cy="8.500" r="1"/><circle cx="84" cy="10" r="1"/><circle cx="100" cy="9.500" r="1"/></g>` : ''}<path d="M9 21H119" stroke="#8E5D31" stroke-width="1.500"/></svg>`,
    perch: () =>
      `<svg width="74" height="60" viewBox="0 0 74 60" style="overflow:visible;display:block" aria-hidden="true"><ellipse cx="38" cy="57" rx="38" ry="4" fill="#0003"/><path d="M8 56L18 8M66 56L56 8" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M8 56L18 8M66 56L56 8" stroke="#B87C46" stroke-width="3.200" stroke-linecap="round"/>${[14, 29, 44].map((y, i) => `<path d="M${10 - i * 3} ${y}H${64 + i * 3}" stroke="${K}" stroke-width="6.500" stroke-linecap="round"/><path d="M${10 - i * 3} ${y}H${64 + i * 3}" stroke="#D29A5E" stroke-width="3.600" stroke-linecap="round"/>`).join('')}</svg>`,
  })
  /* ---- who they are ---- */
  const F = (n, o) => A.FOLK.push(Object.assign({ n }, o))
  F('Noa', {
    k: 'beav',
    w: 'site',
    role: 'Builds things',
    t: [
      [
        'My great-great-grandfather held the nails for a very large boat.',
        'Make thee an ark of gopher wood.',
        'Genesis 6:14',
      ],
      [
        'Measure twice. Then sit down, have a biscuit, and measure again.',
        'Which of you, intending to build a tower, sitteth not down first, and counteth the cost.',
        'Luke 14:28',
      ],
      [
        'Good ground first. Pretty roof after. People always want the roof.',
        'It was founded upon a rock.',
        'Matthew 7:25',
      ],
    ],
    hi: ['Mind the nails.', 'Coming along nicely.', 'Hold this. Thanks.'],
  })
  /* hens have no names of their own: the player names each one. They share these lines, in turn */
  F('Hen', {
    k: 'hen',
    w: 'coop',
    role: 'Lives in your coop',
    t: [
      [
        'A door that opens in the morning. That is all I ever wanted.',
        'Knock, and it shall be opened unto you.',
        'Matthew 7:7',
      ],
      [
        'I slept with both eyes shut. First time in ages.',
        'Thou shalt lie down, and thy sleep shall be sweet.',
        'Proverbs 3:24',
      ],
      [
        'I had an argument with a rooster once. It was a small argument. I moved away.',
        'A soft answer turneth away wrath.',
        'Proverbs 15:1',
      ],
      [
        'I like a house with noise in it.',
        'Behold, how good and how pleasant it is for brethren to dwell together in unity!',
        'Psalm 133:1',
      ],
      [
        'I found a corner. It is mine. You may visit.',
        'The swallow a nest for herself, where she may lay her young.',
        'Psalm 84:3',
      ],
      [
        'I gather everyone up at night. They pretend to mind.',
        'Even as a hen gathereth her chickens under her wings.',
        'Matthew 23:37',
      ],
      [
        'Rain on a good roof is my favorite song.',
        'God is our refuge and strength, a very present help in trouble.',
        'Psalm 46:1',
      ],
    ],
    hi: [
      'Bawk. Good morning.',
      'Mind the straw.',
      'Well? Say hello.',
      'Have you eaten?',
      'Bok?',
      'There you are.',
    ],
  })
  A.HENN = { white: 'White hen', ginger: 'Ginger hen', gray: 'Gray hen', brown: 'Brown hen' }
  /* eggs are goods like any crop, but nothing you can plant */
  A.C.egg = {
    name: 'Eggs',
    price: 0,
    n: 1,
    sell: 18,
    eat: 10,
    ch: 99,
    s: [],
    bg: '#FBEFD8',
    tip: 'Warm from the nest.',
  }
  A._.P.egg = () =>
    A.egg(40)
      .replace(/<svg[^>]*>|<\/svg>/g, '')
      .replace('<ellipse cx="20" cy="34" rx="10" ry="2.500" fill="#0002"/>', '')
  A.goods = () => A.ORDER.concat('egg')
})()
