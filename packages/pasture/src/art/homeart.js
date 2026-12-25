import { PA } from './pa.js'
/* Your own house: ruined, rebuilt and painted outside; one furnished room inside. Same 150 box and 3 x 2 tile footprint the old barn had. Extends PA. */
;(() => {
  const A = PA,
    K = '#5A3322',
    L = `stroke="${K}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round"`
  const svg = (w, h, s) =>
    `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible;display:block" aria-hidden="true">${s}</svg>`
  /* outside. p=0 fresh timber after the rebuild, p=1 painted (chapter 2) */
  A.house = (p) => {
    const W = p ? '#FBEBCB' : '#DCC49A',
      W2 = p ? '#E8D2A6' : '#C4A97C',
      R = p ? '#4F8DBD' : '#9A8574',
      R2 = p ? '#3A709C' : '#7D6A5B',
      R3 = p ? '#8CBBDD' : '#B7A493',
      D = p ? '#F2B632' : '#A9713F',
      D2 = p ? '#CB8F1C' : '#8E5D31',
      S = '#A9A39B',
      S2 = '#8A847D'
    return `<svg viewBox="0 0 150 150" width="150" height="150" aria-hidden="true"><ellipse cx="78" cy="142" rx="68" ry="7" fill="#1d3b10" opacity=".22"/>
 <g><path d="M103 60V22H121V66Z" fill="${S}" ${L}/><path d="M100 17H124V25H100Z" fill="${S2}" ${L}/><path d="M104 36h8M112 47h8M104 56h7" stroke="${S2}" stroke-width="1.800"/>${p ? '<g fill="#fff"><circle class="smk" cx="112" cy="12" r="4.500" opacity=".7"/><circle class="smk" style="animation-delay:-1.500s" cx="112" cy="12" r="4" opacity=".7"/></g>' : ''}</g>
 <path d="M76 142V84H132V142Z" fill="${W2}" ${L}/><path d="M66 90L72 48H126L142 90Z" fill="${R}" ${L}/><path d="M70 62H131M68 76H137M84 48v14M102 48v14M118 48v14M92 62v14M110 62v14M127 62v14M100 76v14M118 76v14" stroke="${R2}" stroke-width="1.600"/><path d="M75 50H125" stroke="${R3}" stroke-width="3" stroke-linecap="round"/>
 <path d="M18 142V76L51 32L84 76V142Z" fill="${W}" ${L}/><path d="M18 134H84V142H18ZM84 134H132V142H84Z" fill="${S}" ${L}/><path d="M32 134v8M46 134v8M70 134v8M98 134v8M114 134v8" stroke="${S2}" stroke-width="1.600"/>
 <path d="M18 88H84" stroke="#B87C46" stroke-width="4"/><path d="M51 32V52" stroke="#B87C46" stroke-width="3.500"/>
 <path d="M9 86L51 27L93 86" fill="none" stroke="${K}" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 86L51 27L93 86" fill="none" stroke="${R}" stroke-width="9.600" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 81L51 25" fill="none" stroke="${R3}" stroke-width="2.400" stroke-linecap="round"/>
 <circle cx="51" cy="66" r="10" fill="#FFE39A" ${L}/><path d="M51 56V76M41 66H61" stroke="${K}" stroke-width="1.700"/>
 <path d="M36 136V111Q36 97 51 97T66 111V136Z" fill="${D}" ${L}/><path d="M46 99V136M56 99V136" stroke="${D2}" stroke-width="1.600"/><circle cx="61" cy="118" r="2" fill="${K}"/><path d="M51 105c-3-4-8 0-5 4l5 5 5-5c3-4-2-8-5-4z" fill="${p ? '#E0574B' : '#8E5D31'}" stroke="${K}" stroke-width="1"/><path d="M31 136H71V143H31Z" fill="${S}" ${L}/>
 <g><path d="M73 98h7" stroke="${K}" stroke-width="2.500" stroke-linecap="round"/><rect x="74" y="100" width="8" height="11" rx="2" fill="#FFD56B" stroke="${K}" stroke-width="1.700"/><path d="M73 100h10" stroke="${K}" stroke-width="2.400" stroke-linecap="round"/></g>
 <rect x="93" y="97" width="30" height="24" rx="2" fill="#FFE39A" ${L}/><path d="M108 97V121M93 108H123" stroke="${K}" stroke-width="1.700"/><path d="M94 98h7q-1 10-7 13zM122 98h-7q1 10 7 13z" fill="#fff" opacity=".85"/><path d="M90 122H126V130H90Z" fill="#B87C46" ${L}/><g stroke="${K}" stroke-width=".8">${[95, 102, 109, 116, 122].map((x, i) => `<circle cx="${x}" cy="${121 - (i % 2) * 1.5}" r="3.600" fill="${p ? ['#F27F9B', '#F5C842', '#fff', '#9A86EA', '#F27F9B'][i] : '#7DB146'}"/>`).join('')}</g>
 ${p ? '' : `<g fill="#EAD5AC" ${L}><path d="M96 66l17-4 2 8-17 4z"/><path d="M22 116l12-2 1 7-12 2z"/></g>`}
 <g><path d="M14 142l2-12H30l2 12z" fill="#C4623F" ${L}/><path d="M23 130Q12 126 15 117 23 119 23 130 24 114 32 116 34 126 23 130Z" fill="#6DAF45" stroke="#3F7A2E" stroke-width="1.400"/>${p ? '<circle cx="16" cy="117" r="3.400" fill="#F27F9B"/><circle cx="31" cy="116" r="3.400" fill="#F5C842"/><circle cx="23" cy="113" r="3.400" fill="#fff"/>' : ''}</g></svg>`
  }
  /* what the wind left: the chimney, half a gable, the lamp still lit */
  A.ruinHouse = () =>
    A.ruinBarn()
      .split('#8E7560')
      .join('#C2AE8B')
      .split('#735C49')
      .join('#A08B69')
      .replace(
        'opacity=".22"/>',
        `opacity=".22"/><path d="M106 142V48L113 42L118 49L126 44V142Z" fill="#9C968E" ${L}/><path d="M107 62h9M116 74h10M107 86h8" stroke="#7F7972" stroke-width="1.800"/>`,
      )
  /* Barnaby's shop in town: the loft window makes way for his sign */
  A.seedBarn = () =>
    A.barn(1).replace(
      /<circle cx="75" cy="50" r="12" fill="#4A2B1C"\/>[\s\S]*?stroke-width="3.400"\/>/,
      '',
    )
  /* ---- inside ---- */
  const Q = [
    ['#6F9DEB', '#F6E7C6', '#D9584A'],
    ['#D9584A', '#F6E7C6', '#F2B632'],
    ['#5DAE86', '#FBF1DA', '#F27F9B'],
    ['#9A86EA', '#FBF1DA', '#F2B632'],
    ['#F2B632', '#FFF6E0', '#4F8DBD'],
  ]
  A.HCOL = Q.length
  Object.assign(A.BP, {
    bed: (n = 0) => {
      const [a, b, c] = Q[n % 5]
      return svg(
        66,
        100,
        `<ellipse cx="33" cy="97" rx="35" ry="4" fill="#0003"/><path d="M2 22V6Q33 -10 64 6V22Z" fill="#B87C46" ${L}/><path d="M8 9Q33 -3 58 9" stroke="#D9A15E" stroke-width="2.200" fill="none"/><path d="M3 20H63V88H3Z" fill="#FFF8E8" ${L}/><path d="M11 23H55Q59 32 55 39H11Q7 32 11 23Z" fill="#fff" ${L}/><path d="M3 45H63V88H3Z" fill="${a}" ${L}/><g>${[0, 1, 2, 3].map((x) => [0, 1, 2].map((y) => ((x + y) % 2 ? '' : `<path d="M${4 + x * 14.5} ${52 + y * 12}h14.500v12h-14.500z" fill="${y === 1 ? c : b}"/>`)).join('')).join('')}</g><path d="M3 45H63V52H3Z" fill="${b}" ${L}/><path d="M3 88V45M63 88V45" ${L}/><path d="M1 84H65V96H1Z" fill="#B87C46" ${L}/><path d="M5 87.500H61" stroke="#D9A15E" stroke-width="2"/>`,
      )
    },
    shelf: () =>
      svg(
        46,
        78,
        `<ellipse cx="23" cy="77" rx="25" ry="3.500" fill="#0003"/><path d="M0 0H46V76H0Z" fill="#B87C46" ${L}/><path d="M4 5H42V25H4ZM4 29H42V49H4ZM4 53H42V72H4Z" fill="#6B4227"/>${[
          [6, 9, 6, '#D9584A'],
          [12, 7, 5, '#4F8DBD'],
          [17, 10, 6, '#F2B632'],
          [23, 8, 5, '#5DAE86'],
          [6, 32, 5, '#9A86EA'],
          [11, 34, 6, '#F3E3C2'],
          [30, 33, 5, '#D9584A'],
          [35, 32, 6, '#4F8DBD'],
        ]
          .map(
            ([x, y, w, c]) =>
              `<path d="M${x} ${y}h${w}V${y < 28 ? 25 : 49}h-${w}z" fill="${c}" stroke="${K}" stroke-width="1"/>`,
          )
          .join(
            '',
          )}<path d="M30 25l6-15 5 2-6 13z" fill="#F3E3C2" stroke="${K}" stroke-width="1"/><g><path d="M19 49v-7h9v7z" fill="#C4623F" stroke="${K}" stroke-width="1"/><path d="M23 42q-6-3-3-7 4 2 3 7 1-8 6-6 1 5-6 6z" fill="#7DB146" stroke="#3F7A2E" stroke-width=".8"/></g><path d="M8 72V61H20V72Z" fill="#C98E52" stroke="${K}" stroke-width="1"/><circle cx="32" cy="66" r="5.500" fill="#6F9DEB" stroke="${K}" stroke-width="1"/><path d="M8 0q7-5 15-1 8-4 15 1v-7q-8-4-15 0-8-4-15 0z" fill="#fff" ${L}/><path d="M23-7V-1M12-5q4-1.500 8 0M26-5q4-1.500 8 0" stroke="#C9B48A" stroke-width="1.200"/><path d="M23-8v11" stroke="#D9584A" stroke-width="2"/>`,
      ),
    lite: () =>
      svg(
        34,
        44,
        `<g transform="translate(9 9)"><path d="M3 8Q3 0 8 0T13 8" fill="none" stroke="${K}" stroke-width="1.800"/><path d="M1 9H15L13 5H3Z" fill="#6B4A86" stroke="${K}" stroke-width="1.400"/><rect x="2.500" y="9" width="11" height="12" rx="2" fill="#FFE9A8" stroke="${K}" stroke-width="1.400"/><path class="flm" d="M8 20C4 19 5 15 8 11 11 15 12 19 8 20Z" fill="#F59A2E"/><path d="M1 21H15V24H1Z" fill="#6B4A86" stroke="${K}" stroke-width="1.400"/></g>`,
      ),
    hearth: () =>
      svg(
        74,
        100,
        `<ellipse cx="37" cy="97" rx="42" ry="5" fill="#0003"/><path d="M10 -4H64V44H10Z" fill="#B3ADA5" ${L}/><path d="M10 8h16M40 8h24M20 20h26M10 32h14M44 32h20M26 -4v12M40 8v12M20 20v12M52 20v12" stroke="#8F8981" stroke-width="1.600"/><path d="M2 44H72V90H2Z" fill="#B3ADA5" ${L}/><path d="M2 58h10M62 58h10M2 72h10M62 72h10" stroke="#8F8981" stroke-width="1.600"/><path d="M13 90V64Q13 52 37 52T61 64V90Z" fill="#2E1A12" ${L}/><path d="M22 88H52" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M22 88H52" stroke="#B87C46" stroke-width="4.500" stroke-linecap="round"/><path class="flm" d="M37 86C22 85 22 73 30 66 31 70 34 71 35 66 35 62 37 59 40 57 40 64 52 70 50 79 48 85 43 86 37 86Z" fill="#F59A2E"/><path class="flm" d="M37 85C29 84 30 77 35 73 37 76 39 74 40 70 45 76 46 84 37 85Z" fill="#FFE07A"/><path d="M-2 39H76V47H-2Z" fill="#B87C46" ${L}/><path d="M2 41.500H72" stroke="#D9A15E" stroke-width="1.800"/><path d="M12 39v-9h9v9zM21 32h3v4h-3" fill="#D9584A" ${L}/><path d="M28 39v-9h9v9zM37 32h3v4h-3" fill="#4F8DBD" ${L}/><path d="M50 39V28h13v11z" fill="#F3E3C2" ${L}/><path d="M56.500 36c-6-4-2-8 0-5 2-3 6 1 0 5z" fill="#E0574B"/><path d="M-2 90H76V98H-2Z" fill="#8F8981" ${L}/>`,
      ),
    rug: (n = 0) => {
      const [a, b, c] = Q[n % 5]
      return svg(
        124,
        62,
        `<ellipse cx="62" cy="33" rx="61" ry="29" fill="#0002"/><ellipse cx="62" cy="31" rx="60" ry="28" fill="${a}" ${L}/><ellipse cx="62" cy="31" rx="50" ry="22.500" fill="${b}"/><ellipse cx="62" cy="31" rx="39" ry="17" fill="${c}"/><ellipse cx="62" cy="31" rx="28" ry="11.500" fill="${b}"/><path d="M62 38c-14-7-6-16 0-9 6-7 14 2 0 9z" fill="${a}"/><ellipse cx="62" cy="31" rx="55" ry="25" fill="none" stroke="#fff" stroke-width="1.400" stroke-dasharray="4 4" opacity=".7"/>`,
      )
    },
    table: () => {
      const ch = (x, f) =>
        `<g transform="translate(${x} 20)${f ? ' scale(-1 1)' : ''}"><path d="M0 -14H7V30H0Z" fill="#8E5D31" ${L}/><path d="M7 10H20V18H7Z" fill="#C98E52" ${L}/><path d="M17 18V30" stroke="${K}" stroke-width="3.500"/></g>`
      return svg(
        86,
        60,
        `<ellipse cx="43" cy="56" rx="44" ry="4.500" fill="#0003"/>${ch(-3)}${ch(89, 1)}<path d="M22 30V54M64 30V54" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M22 30V54M64 30V54" stroke="#B87C46" stroke-width="3.800" stroke-linecap="round"/><path d="M13 8H73V34H13Z" fill="#D9A15E" ${L}/><path d="M13 34H73V40H13Z" fill="#A9713F" ${L}/><path d="M36 8H50V40H36Z" fill="#fff" opacity=".9"/><path d="M36 37H50" stroke="#D9584A" stroke-width="1.600"/><ellipse cx="24" cy="22" rx="7" ry="4.500" fill="#fff" ${L}/><ellipse cx="62" cy="22" rx="7" ry="4.500" fill="#fff" ${L}/><path d="M34 21Q35 11 43 11T52 21Q43 25 34 21Z" fill="#D9923F" ${L}/><path d="M39 14l2 4M44 13l2 4" stroke="#F6D79A" stroke-width="1.700" stroke-linecap="round"/>`,
      )
    },
    chest: () =>
      svg(
        56,
        44,
        `<ellipse cx="28" cy="42" rx="30" ry="3.500" fill="#0003"/><path d="M2 18H54V41H2Z" fill="#A9713F" ${L}/><g class="cl9"><path d="M2 19V10Q2 2 12 2H44Q54 2 54 10V19Z" fill="#C98E52" ${L}/><path d="M7 7h30" stroke="#E9BE84" stroke-width="2.200" stroke-linecap="round"/></g><path d="M10 3V41M46 3V41" stroke="#6B4A86" stroke-width="4"/><rect x="23" y="15" width="10" height="11" rx="2" fill="#F2B632" ${L}/><circle cx="28" cy="20" r="1.500" fill="${K}"/>`,
      ),
    /* two doors and a drawer; the end of a scarf got caught in them */
    closet: () =>
      svg(
        48,
        86,
        `<ellipse cx="24" cy="83" rx="26" ry="3.500" fill="#0003"/><path d="M7 78V83M41 78V83" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M7 78V83M41 78V83" stroke="#A9713F" stroke-width="3.800" stroke-linecap="round"/><path d="M2 7H46V79H2Z" fill="#B87C46" ${L}/><path d="M6 13H24V64H6ZM24 13H42V64H24Z" fill="#C98E52" ${L}/><path d="M9.500 17H20.500V35H9.500ZM27.500 17H38.500V35H27.500ZM9.500 42H20.500V60H9.500ZM27.500 42H38.500V60H27.500Z" fill="#B87C46" stroke="${K}" stroke-width="1"/><path d="M11.500 19.500h7M29.500 19.500h7M11.500 44.500h7M29.500 44.500h7" stroke="#D9A15E" stroke-width="1.800" stroke-linecap="round"/><path d="M22 45h5.500v14l-2.700-2-2.800 2z" fill="#D9584A" stroke="${K}" stroke-width="1"/><path d="M22.500 52.500h4.500" stroke="#F6E7C6" stroke-width="1.800"/><circle cx="20.800" cy="38.500" r="1.900" fill="#F2B632" stroke="${K}" stroke-width="1"/><circle cx="27.200" cy="38.500" r="1.900" fill="#F2B632" stroke="${K}" stroke-width="1"/><path d="M6 67H42V76H6Z" fill="#C98E52" ${L}/><circle cx="24" cy="71.500" r="1.900" fill="#F2B632" stroke="${K}" stroke-width="1"/><path d="M-1 9V2Q24 -7 49 2V9Z" fill="#A9713F" ${L}/><path d="M4 3.500Q24 -3 44 3.500" stroke="#D9A15E" stroke-width="2" stroke-linecap="round" fill="none"/>`,
      ),
  })
  /* id, name, x, y, w, h, line, verse, reference */
  A.HOMEB = [
    [
      'bed',
      'Your bed',
      29,
      170,
      66,
      100,
      '',
      'I will both lay me down in peace, and sleep.',
      'Psalm 4:8',
    ],
    [
      'shelf',
      'The bookshelf',
      106,
      118,
      46,
      78,
      'Seed almanacs, a book of knots, and one open Bible that never gathers dust.',
      'Thy word is a lamp unto my feet, and a light unto my path.',
      'Psalm 119:105',
    ],
    [
      'lite',
      'The lamp in the window',
      160,
      120,
      34,
      44,
      'It has never gone out. You can see it from the road.',
      'When he was yet a great way off, his father saw him, and had compassion.',
      'Luke 15:20',
    ],
    [
      'hearth',
      'The hearth',
      197,
      110,
      74,
      100,
      'Three mugs on the shelf. One is yours. Two are for whoever knocks.',
      'As one whom his mother comforteth, so will I comfort you.',
      'Isaiah 66:13',
    ],
    [
      'rug',
      'The rug',
      98,
      250,
      124,
      62,
      '',
      'Except the LORD build the house, they labour in vain that build it.',
      'Psalm 127:1',
    ],
    [
      'table',
      'The table',
      178,
      328,
      86,
      60,
      'Two chairs. Barnaby insisted.',
      'If any man hear my voice, and open the door, I will come in to him, and will sup with him.',
      'Revelation 3:20',
    ],
    [
      'chest',
      'Your chest',
      34,
      338,
      56,
      44,
      'Empty, for now. Good things take up room slowly.',
      'For where your treasure is, there will your heart be also.',
      'Matthew 6:21',
    ],
    /* opens the closet, so it says nothing */
    ['closet', 'Your wardrobe', 225, 226, 48, 86, '', '', ''],
  ]
  A.HOMEHI = [
    'Home. It still smells of fresh timber.',
    'The fire is lit. Sit down a minute.',
    'Boots off. The floor is new.',
    'Somebody left the lamp on for you.',
  ]
})()
