import { PA } from './pa.js'
/* Inside your barn: the roof lifts off and you look down at the same angle and tile size as the pasture (28 x 22). MVP: design and lore only. Empty on purpose, and ready for someone.
   Floor: 9 columns x 12 rows, origin (23.5, 190). Animals can later walk it with the pasture's own pathing. */
;(() => {
  const A = PA,
    K = '#5A3322',
    L = `stroke="${K}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round"`,
    FX = 23.5,
    FY = 190,
    CW = 28,
    CH = 22,
    CO = 9,
    RO = 12,
    X2 = FX + CO * CW,
    Y2 = FY + RO * CH
  A.BGRID = { x: FX, y: FY, w: CW, h: CH, cols: CO, rows: RO }
  const svg = (w, h, s, vb) =>
    `<svg width="${w}" height="${h}" viewBox="${vb || `0 0 ${w} ${h}`}" style="overflow:visible;display:block" aria-hidden="true">${s}</svg>`
  A.inside = ({
    sea = 0,
    s,
    night = 0,
    rows = 12,
    bare = 0,
    wins,
    wall = ['#A55F41', '#8E4E36', '#7E4531'],
  }) => {
    const RO = rows,
      Y2 = FY + RO * CH
    const g = [
        ['#B2BC6B', '#97A758'],
        ['#A9C85A', '#8AB248'],
        ['#C6A95E', '#A98B48'],
        ['#E9F0F5', '#CFDDE7'],
      ][sea],
      tf = ['#7DB146', '#6FA33E', '#9A7A3A', '#B4C6D2'][sea]
    let r = 17
    const rnd = () => {
      r = (r * 9301 + 49297) % 233280
      return r / 233280
    }
    let planks = '',
      straw = '',
      tufts = ''
    for (let y = 0; y < RO; y++) {
      const c = ['#C08E58', '#BA8751', '#C4945F'][y % 3]
      planks += `<rect x="${FX}" y="${FY + y * CH}" width="${CO * CW}" height="${CH + 0.5}" fill="${c}"/><path d="M${FX} ${FY + y * CH}H${X2}" stroke="#9A6A3C" stroke-width="1.300"/>`
      const j = (y * 83) % CO
      ;[j, (j + 4) % CO].forEach(
        (k) =>
          (planks += `<path d="M${FX + k * CW + 9} ${FY + y * CH}v${CH}" stroke="#9A6A3C" stroke-width="1.300"/><circle cx="${FX + k * CW + 5.5}" cy="${FY + y * CH + 5}" r=".9" fill="#7B5530"/><circle cx="${FX + k * CW + 12.5}" cy="${FY + y * CH + 5}" r=".9" fill="#7B5530"/>`),
      )
    }
    for (let i = 0; i < 54; i++) {
      const x = FX + 6 + rnd() * (CO * CW - 14),
        y = FY + 6 + rnd() * (RO * CH - 12),
        a = rnd() * 3
      straw += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(a) * 7).toFixed(1)} ${(Math.sin(a) * 3).toFixed(1)}"/>`
    }
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 299,
        y = 110 + rnd() * 530
      if (x > 8 && x < 291 && y < Y2 + 22) continue
      tufts += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l-3-6M${x.toFixed(0)} ${y.toFixed(0)}v-7M${x.toFixed(0)} ${y.toFixed(0)}l3-6"/>`
    }
    const win = (x) =>
      `<g transform="translate(${x} 122)"><rect width="34" height="32" rx="3" fill="url(#bis)"/>${night ? '<circle cx="24" cy="10" r="4" fill="#FFF6D6"/><circle cx="8" cy="9" r="1" fill="#fff"/><circle cx="13" cy="19" r="1" fill="#fff"/>' : `<path d="M0 24Q9 17 18 22T34 20V32H0Z" fill="${['#94BC86', '#83AF6C', '#C99F5F', '#E9F0F4'][sea]}"/>`}<path d="M17 0V32M0 15H34" stroke="#E9CFA0" stroke-width="2.500"/><rect width="34" height="32" rx="3" fill="none" stroke="#E9CFA0" stroke-width="3.500"/><path d="M-3 34H37" stroke="#8E5D31" stroke-width="4" stroke-linecap="round"/></g>`
    return svg(
      299,
      647,
      `<defs><linearGradient id="bis" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.top}"/><stop offset="1" stop-color="${s.bot}"/></linearGradient><linearGradient id="big" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset="1" stop-color="${g[1]}"/></linearGradient><linearGradient id="biw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${wall[0]}"/><stop offset="1" stop-color="${wall[1]}"/></linearGradient></defs>
 <rect width="299" height="647" fill="url(#big)"/><g stroke="${tf}" stroke-width="1.500" stroke-linecap="round" fill="none">${tufts}</g>
 <path d="M126 ${Y2 + 6}H173L186 647H113Z" fill="#D9BE8B"/><path d="M126 ${Y2 + 6}L113 647M173 ${Y2 + 6}L186 647" stroke="#B99A66" stroke-width="2"/>
 <path d="M8 112H291L299 ${Y2 + 22}H0Z" fill="#1d3b10" opacity=".16"/>
 ${planks}${bare ? '' : `<g stroke="#E8C063" stroke-width="1.700" stroke-linecap="round">${straw}</g>`}
 ${night ? '' : `<g fill="#FFF0BE" opacity=".34" transform="translate(${wins ? wins[wins.length - 1] - 44 : 0} 0)"><path d="M46 194H80L106 262H72Z"/><path d="M132 194H166L192 262H158Z" opacity="0"/></g>`}
 <rect x="${FX}" y="106" width="${CO * CW}" height="${FY - 106}" fill="url(#biw)"/><g stroke="${wall[2]}" stroke-width="1.500">${Array.from({ length: 17 }, (_, i) => `<path d="M${FX + 8 + i * 14.7} 106V${FY}"/>`).join('')}</g><path d="M${FX} ${FY - 6}H${X2}V${FY + 1}H${FX}Z" fill="#6B3A2A"/><path d="M${FX} ${FY + 1}H${X2}V${FY + 9}H${FX}Z" fill="#3B2116" opacity=".28"/>
 ${(wins || (rows < 12 ? [38, 226] : [44])).map(win).join('')}
 <path d="M11 96H288V108H11Z" fill="#A9713F" ${L}/><path d="M14 99.500H285" stroke="#CD9A63" stroke-width="2.200"/><g stroke="#8E5D31" stroke-width="1.300"><path d="M58 97V107M112 97V107M166 97V107M220 97V107"/></g>
 <path d="M11 106H${FX}V${Y2 + 10}H11Z" fill="#A9713F" ${L}/><path d="M14.500 108V${Y2 + 7}" stroke="#CD9A63" stroke-width="2.200"/><path d="M${X2} 106H288V${Y2 + 10}H${X2}Z" fill="#96612F" ${L}/><path d="M${X2 + 3} 108V${Y2 + 7}" stroke="#BC8850" stroke-width="2"/><path d="M${FX} 106h5V${Y2}h-5z" fill="#3B2116" opacity=".2"/>
 <path d="M11 ${Y2}H124V${Y2 + 12}H11ZM175 ${Y2}H288V${Y2 + 12}H175Z" fill="#A9713F" ${L}/><path d="M14 ${Y2 + 3.5}H121M178 ${Y2 + 3.5}H285" stroke="#CD9A63" stroke-width="2.200"/><path d="M11 ${Y2 + 12}H124V${Y2 + 24}H11ZM175 ${Y2 + 12}H288V${Y2 + 24}H175Z" fill="#8E4E36" ${L}/>
 <path d="M124 ${Y2}H175V${Y2 + 22}H124Z" fill="#D9B27A"/><path d="M130 ${Y2 - 13}H169V${Y2 + 3}H130Z" fill="#8B5BB5" ${L}/><path d="M134 ${Y2 - 9.5}H165V${Y2 - 0.5}H134Z" fill="none" stroke="#C9A6E6" stroke-width="1.500"/>`,
    )
  }
  /* things that answer a tap. Each is its own piece so it can move */
  A.BP = {
    lamp: () =>
      svg(
        40,
        58,
        `<path d="M20 0V14" stroke="${K}" stroke-width="2.200"/><path d="M11 20Q11 11 20 11T29 20" fill="none" stroke="${K}" stroke-width="2.500"/><path d="M8 22H32L29 16H11Z" fill="#6B4A86" ${L}/><rect x="10" y="22" width="20" height="24" rx="4" fill="#FFE9A8" ${L}/><path class="flm" d="M20 43C13 42 14 35 20 27 26 35 27 42 20 43Z" fill="#F59A2E"/><path class="flm" d="M20 42.500C17 42 17.500 38 20 34 22.500 38 23 42 20 42.500Z" fill="#FFF1B8"/><path d="M7 46H33V51H7Z" fill="#6B4A86" ${L}/><path d="M13.500 25v7" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".85"/>`,
      ),
    nest: () =>
      svg(
        96,
        44,
        `<ellipse cx="48" cy="42" rx="50" ry="4" fill="#0003"/><path d="M0 0H96V41H0Z" fill="#8E5D31" ${L}/><path d="M-2 -4H98V4H-2Z" fill="#C98E52" ${L}/>${[0, 1, 2].map((i) => `<g transform="translate(${4 + i * 30.5} 7)"><rect width="27" height="21" rx="2" fill="#4A2B1C" ${L}/><g class="ns9" style="animation-delay:${i * 0.08}s"><path d="M1.500 21V14Q13.500 6 25.500 14V21Z" fill="#E8C063" stroke="#A9782A" stroke-width="1.300"/><path d="M5 16q4-3 8-2M14 17q5-2 9 0M7 19.500q5-2 9 0" stroke="#B98A34" stroke-width="1.300" fill="none" stroke-linecap="round"/></g><path d="M0 21H27V28H0Z" fill="#C98E52" ${L}/><rect x="8" y="22.700" width="11" height="4" rx="1" fill="#F3E3C2"/></g>`).join('')}`,
      ),
    bowls: () =>
      svg(
        118,
        40,
        [
          ['#6F9DEB', 16, 10],
          ['#F6C443', 58, 10],
          ['#D9584A', 100, 10],
          ['#7CC05A', 37, 28],
          ['#F3E3C2', 79, 28],
        ]
          .map(
            ([c, x, y], i) =>
              `<g class="bw9" style="animation-delay:${i * 0.07}s"><ellipse cx="${x}" cy="${y + 8}" rx="14" ry="3.500" fill="#0003"/><path d="M${x - 13} ${y}H${x + 13}Q${x + 11} ${y + 9} ${x} ${y + 9}T${x - 13} ${y}Z" fill="${c}" ${L}/><ellipse cx="${x}" cy="${y}" rx="13" ry="5" fill="${c}" ${L}/><ellipse cx="${x}" cy="${y + 0.6}" rx="9.500" ry="3.200" fill="#5B3521"/></g>`,
          )
          .join(''),
      ),
    hay: () => {
      const b = (x, y, k = 1) =>
        `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0H44V14H0Z" fill="#EFC96A" ${L}/><path d="M0 14H44V32H0Z" fill="#D9AE4E" ${L}/><path d="M12 0V32M32 0V32" stroke="#8E5D31" stroke-width="2.400"/><path d="M3 5h6M16 8h11M35 5h6M3 20h6M16 24h12M35 22h6M17 18h8M4 27h5" stroke="#F8DF9A" stroke-width="1.500" stroke-linecap="round"/></g>`
      return svg(
        92,
        78,
        `<ellipse cx="46" cy="75" rx="48" ry="5" fill="#0003"/>${b(0, 42)}${b(45, 44)}<g class="hy9">${b(20, 10)}</g>`,
      )
    },
    marks: () =>
      svg(
        14,
        74,
        `<path d="M1 0H13V74H1Z" fill="#B87C46" ${L}/><path d="M4 3V71" stroke="#D29A5E" stroke-width="2"/><g stroke="#FFF1D0" stroke-width="1.700" stroke-linecap="round"><path d="M5 66h6M5 60h6M5 53h6M5 48h6M5 40h6"/></g>`,
      ),
    /* the stall: 3 x 5 tiles against the right wall. The gate swings */
    stall: () =>
      svg(
        88,
        124,
        `<path d="M4 8H88V112H4Z" fill="#8A5F35"/><path d="M4 8H88V112H4Z" fill="#E2B65A" opacity=".55"/><g stroke="#F3D486" stroke-width="1.800" stroke-linecap="round">${Array.from({ length: 26 }, (_, i) => `<path d="M${10 + ((i * 31) % 72)} ${18 + ((i * 17) % 86)}l${i % 2 ? 6 : 5} ${(i % 3) - 1}"/>`).join('')}</g><path d="M22 92Q44 78 72 92" stroke="#B98A34" stroke-width="2" fill="none" opacity=".6"/>
  <g><path d="M4 2V112" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M4 2V112" stroke="#B87C46" stroke-width="3.800" stroke-linecap="round"/>${[6, 34, 62, 90].map((y) => `<path d="M0 ${y}H8V${y + 13}H0Z" fill="#C98E52" ${L}/>`).join('')}</g>
  <g><path d="M0 96H36V122H0Z" fill="#8E5D31" ${L}/><path d="M0 92H36V99H0Z" fill="#C98E52" ${L}/><path d="M2 108H34" stroke="#6B4227" stroke-width="1.500"/><path d="M80 92H88V122H80Z" fill="#C98E52" ${L}/></g>
  <g class="gt9"><path d="M36 96H80V122H36Z" fill="#A9713F" ${L}/><path d="M36 92H80V99H36Z" fill="#D29A5E" ${L}/><path d="M39 102L77 119M77 102L39 119" stroke="#E9CFA0" stroke-width="2.400"/><g transform="translate(45 104)"><rect width="26" height="13" rx="2" fill="#F3E3C2" ${L}/><path d="M5 3.300V9.700M10 3.300V9.700M5 6.500H10" stroke="#6B4227" stroke-width="1.700" stroke-linecap="round"/><path d="M13.500 7.500q2-2 4 0t5-1" stroke="#CDB283" stroke-width="1.500" fill="none"/></g></g>`,
      ),
    shoe: () =>
      svg(
        24,
        26,
        `<path d="M12 0V4" stroke="${K}" stroke-width="2"/><path d="M5 23Q-1 10 6 6 12 2 18 6 25 10 19 23" fill="none" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M5 23Q-1 10 6 6 12 2 18 6 25 10 19 23" fill="none" stroke="#C3CEDA" stroke-width="3.800" stroke-linecap="round"/>`,
      ),
  }
  /* id, name, where (x, y, w, h in the 299 space), what is drawn there, lore, verse, reference */
  A.BARN = [
    [
      'nest',
      'Nest boxes',
      30,
      164,
      96,
      46,
      'Three boxes, swept clean. The straw is new. There have been no hens here for three summers.',
      'Yea, the sparrow hath found an house, and the swallow a nest for herself.',
      'Psalm 84:3',
    ],
    [
      'lamp',
      'The lamp',
      128,
      108,
      40,
      58,
      'It has never gone out. Barnaby says it runs itself now. He still checks.',
      'When he was yet a great way off, his father saw him, and had compassion.',
      'Luke 15:20',
    ],
    [
      'marks',
      'Marks on the post',
      171,
      120,
      14,
      74,
      'Little lines cut in the wood. Lambs, measured every spring. There is plenty of post left.',
      'One generation shall praise thy works to another.',
      'Psalm 145:4',
    ],
    [
      'stall',
      'The big stall',
      188,
      186,
      88,
      124,
      'The gate is worn smooth where someone tall used to lean. Only the first letter of the name is left: H.',
      'Behold, I will do a new thing; now it shall spring forth.',
      'Isaiah 43:19',
    ],
    [
      'bowls',
      'Five bowls',
      58,
      268,
      118,
      40,
      'Somebody has set out bowls. Nobody has come yet. They are not dusty.',
      'Thou preparest a table before me.',
      'Psalm 23:5',
    ],
    [
      'hay',
      'The hay',
      28,
      352,
      92,
      78,
      'Enough hay for twenty. Barnaby put it up when there was only him.',
      'It is done as thou hast commanded, and yet there is room.',
      'Luke 14:22',
    ],
  ]
  A.BARNHI = [
    'It is quiet in here. It will not always be.',
    'The wind has gone round to the south. Good travelling weather.',
    'You could hear a hoofbeat from a long way off, on a day like this.',
    'Swept, stocked, and waiting.',
  ]
})()
