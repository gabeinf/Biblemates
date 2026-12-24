import { PA } from './pa.js'
/* The hours: sleeping flock lines, the cart ride and the road arches. Extends PA. */
;(() => {
  const A = PA,
    I = '#2B1B12',
    L = `stroke="${I}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"`,
    G = '#9E9592',
    G2 = '#837A78',
    K = '#5A3322',
    W = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`
  /* one silhouette: all the ink first (body and near legs together), then all the gray on top. No joins, so nothing can gap or poke out in any pose */
  const lp = (x) => `M${x} 86A5.5 5.5 0 0 1 ${x + 11} 86L${x + 10} 116H${x + 1}Z`,
    lg = (x, cls, in9) => `<g class="rl9 ${cls}" style="transform-origin:${x + 5.5}px 86px">${in9}</g>`
  const ink = (x, cls) =>
      lg(
        x,
        cls,
        `<path d="${lp(x)}" fill="${I}" stroke="${I}" stroke-width="4.800" stroke-linejoin="round"/>`,
      ),
    skin = (x, c, cls) =>
      lg(
        x,
        cls,
        `<path d="${lp(x)}" fill="${c}"/><path d="M${x} 113H${x + 11}V122H${x - 1}Z" fill="#4A3A34" ${L}/>`,
      ),
    leg = (x, c, cls) => ink(x, cls) + skin(x, c, cls)
  const BODY =
    'M40 46L58 34C64 44 70 48 80 48H112C126 48 133 56 133 69 133 84 124 93 110 93H74C60 93 54 84 52 74 49 64 44 56 40 46Z'
  const CAP = `<path d="M30 16Q38 -10 62 -6 76 -2 80 14 70 6 62 12 L61 20Q46 8 30 16Z" fill="#6F86D6" ${L}/><path d="M46 -5l3 13M60 -6l1 15" stroke="#A9B8F0" stroke-width="3" stroke-linecap="round"/><circle cx="80" cy="16" r="5" fill="#fff" ${L}/><path d="M27 17Q45 6 64 20" fill="none" stroke="${I}" stroke-width="9" stroke-linecap="round"/><path d="M27 17Q45 6 64 20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`
  const head = (
    z,
  ) => `<g class="hd8"><path d="M46 12L41 -10Q50 -8 54 11Z" fill="${G2}" ${L}/><path d="M56 15L62 -8Q70 2 62 21Z" fill="${G}" ${L}/><path d="M58.500 13L62 0Q65 6 60.500 16Z" fill="#E9B7A8"/>
 <path d="M60 22C62 37 55 49 41 53 28 57 13 57 9 48 6 40 14 34 22 31 26 19 34 11 44 10 54 10 59 15 60 22Z" fill="${G}" ${L}/><path d="M23 31C13 34 6 40 9 48 13 57 28 57 36 54 35 45 31 37 23 31Z" fill="#F3EBE0" ${L}/>
 ${z ? `<path d="M34 31q5 4 10 0" fill="none" stroke="${I}" stroke-width="2.600" stroke-linecap="round"/>` : `<ellipse cx="39" cy="30" rx="3.500" ry="4.700" fill="${I}"/><circle cx="37.800" cy="28" r="1.400" fill="#fff"/><path d="M34 22q5-4 10-1" fill="none" stroke="#5A4A44" stroke-width="2" stroke-linecap="round"/>`}<ellipse cx="46" cy="39" rx="5" ry="3.300" fill="#EE8F86" opacity=".55"/><ellipse cx="15" cy="42" rx="1.700" ry="2.300" fill="#5A4A44"/><path d="M17 49q6 3.500 12-.5" fill="none" stroke="${I}" stroke-width="2" stroke-linecap="round"/>
 ${z ? CAP : `<path d="M34 12Q36 -2 47 -1T59 14Q46 7 34 12Z" fill="#F2CF72" ${L}/><path d="M34 11Q46 5 59 13L59 17Q46 10 33 15Z" fill="#3F8F86"/><path d="M22 19Q44 4 70 21 46 13 22 19Z" fill="#E8BE5B" ${L}/>`}</g>`
  /* Barnaby from the side, in his portrait's ink. He faces left */
  const donkey =
    () => `<g class="dn9">${leg(74, G2, 'b')}${leg(106, G2, 'a')}<path d="M130 60Q146 62 143 84" fill="none" stroke="${I}" stroke-width="7" stroke-linecap="round"/><path d="M130 60Q146 62 143 84" fill="none" stroke="${G}" stroke-width="3" stroke-linecap="round"/><path d="M138 82Q143 78 148 84 148 96 142 99 137 92 138 82Z" fill="#4A3A34" ${L}/>
 <path d="${BODY}" fill="${I}" stroke="${I}" stroke-width="4.800" stroke-linejoin="round"/>${ink(60, 'a')}${ink(116, 'b')}<path d="${BODY}" fill="${G}"/>${skin(60, G, 'a')}${skin(116, G, 'b')}<path d="M72 70Q92 79 113 70" fill="none" stroke="#fff" stroke-width="5" opacity=".18" stroke-linecap="round"/>
 
 <path d="M97 49Q93 70 97 92" fill="none" stroke="${K}" stroke-width="5"/><path d="M97 49Q93 70 97 92" fill="none" stroke="#B87C46" stroke-width="2.600"/><circle cx="95" cy="72" r="3.600" fill="#F2B632" stroke="${K}" stroke-width="1.500"/>
 <path d="M58 20C68 28 72 38 80 47L68 48C61 41 57 34 54 26Z" fill="#4A3A34" ${L}/>
 ${head()}
 <path d="M42 53Q55 52 63 40L69 48Q61 62 46 63Z" fill="#3F8F86" ${L}/><path d="M50 60L46 74 54 71 57 78 61 57Z" fill="#4FA59B" ${L}/></g>`
  const back = () =>
    `<ellipse cx="128" cy="124" rx="112" ry="6" fill="#0003"/><path d="M95 74L150 88" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M95 74L150 88" stroke="#B87C46" stroke-width="3.600" stroke-linecap="round"/>${donkey()}<path d="M145 66H229V96H145Z" fill="#6B4227" ${W}/><path d="M145 72H229M145 82H229" stroke="#54331D" stroke-width="1.600"/><path d="M142 62H232V69H142Z" fill="#B87C46" ${W}/>`
  const front = (
    cargo = '',
  ) => `${cargo}<g fill="#F0CB6A" stroke="#A9782A" stroke-width="1.200" stroke-linejoin="round"><path d="M146 80Q150 70 156 77 160 69 166 77L166 84H146Z"/><path d="M206 80Q211 70 217 77 222 71 228 79V84H206Z"/></g><path d="M139 82H235L228 112H147Z" fill="#C98E52" ${W}/><path d="M142 92H232M145 102H230" stroke="#A9713F" stroke-width="2"/><path d="M160 83L163 111M214 83L211 111" stroke="${K}" stroke-width="5"/><path d="M160 83L163 111M214 83L211 111" stroke="#8E5D31" stroke-width="2.600"/><path d="M136 77H238V85H136Z" fill="#DDA766" ${W}/><path d="M140 79.500H232" stroke="#F0C88C" stroke-width="1.800" stroke-linecap="round"/>
 <g><path d="M143 78V48Q143 41 150 41" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/><path d="M150 41V45" stroke="${K}" stroke-width="2"/><path d="M145 45H155L153 49H147Z" fill="#6B4A86" stroke="${K}" stroke-width="1.300"/><rect class="lt9" x="145.500" y="49" width="9" height="11" rx="2" fill="#FFE9A8" stroke="${K}" stroke-width="1.500"/><path d="M145 60H155V62.500H145Z" fill="#6B4A86" stroke="${K}" stroke-width="1.300"/></g>
 <g class="wh9" style="transform-origin:187px 108px"><circle cx="187" cy="108" r="17" fill="#E3C08C" ${W} stroke-width="3"/><circle cx="187" cy="108" r="12" fill="#A9C96A00" stroke="#8E5D31" stroke-width="2"/><path d="M187 92V124M171 108H203M175.700 96.700L198.300 119.300M198.300 96.700L175.700 119.300" stroke="${K}" stroke-width="3"/><circle cx="187" cy="108" r="4.500" fill="#F2B632" ${W}/></g>`
  const S = (s, w = 240) =>
    `<svg viewBox="0 -14 240 144" width="${w}" height="${w * 0.6}" style="overflow:visible;display:block" aria-hidden="true">${s}</svg>`
  A.ride = { back: () => S(back()), front: () => S(front()) }
  /* Barnaby in town: the same drawing, small. Awake he walks; asleep he lies down with his nightcap on */
  const tiny = (x) =>
    `<svg class="dkq" viewBox="0 -16 150 142" style="overflow:visible" aria-hidden="true"><ellipse cx="92" cy="122" rx="54" ry="6" fill="#0003"/>${x}</svg>`
  A.mini = () =>
    tiny(
      donkey()
        .replace(/class="rl9 (.)"/g, 'class="lg $1"')
        .replace('class="dn9"', 'class="bd"')
        .replace('class="hd8"', 'class="hdk"'),
    )
  A.miniZ = () =>
    tiny(
      `<g class="slp"><path d="M136 92Q148 98 144 114" fill="none" stroke="${I}" stroke-width="7" stroke-linecap="round"/><path d="M136 92Q148 98 144 114" fill="none" stroke="${G}" stroke-width="3" stroke-linecap="round"/><path d="M46 88C50 70 70 63 94 63 124 64 140 80 140 100 140 115 128 122 108 122H64C48 122 42 106 46 88Z" fill="${G}" ${L}/><path d="M70 72Q94 64 118 74" fill="none" stroke="#fff" stroke-width="5" opacity=".18" stroke-linecap="round"/><path d="M96 63Q90 92 97 121" fill="none" stroke="${K}" stroke-width="5"/><path d="M96 63Q90 92 97 121" fill="none" stroke="#B87C46" stroke-width="2.600"/><path d="M108 104Q134 98 138 114 138 122 128 122H100Z" fill="${G2}" ${L}/><path d="M100 113H112V122H98Z" fill="#4A3A34" ${L}/><path d="M72 108H42Q34 109 34 115.500T42 122H78Z" fill="${G2}" ${L}/><path d="M44 108H36Q30 110 30 115.500T36 122H44Z" fill="#4A3A34" ${L}/><path d="M44 84Q58 82 66 72L74 84Q64 98 46 98Z" fill="#3F8F86" ${L}/><g transform="translate(-4 56)">${head(1)}</g></g>`,
    )
  /* the small cart that hauls the box overnight: same donkey, same cart */
  A.cart = (b = 0) =>
    `${S(back() + front(b ? `<g transform="translate(168 42) scale(1)">${A.coin(40).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>` : '<circle cx="160" cy="70" r="10" fill="#F28A35" stroke="#A9541A" stroke-width="1.500"/><circle cx="183" cy="66" r="13" fill="#8CCB5E" stroke="#2F6B33" stroke-width="1.500"/><circle cx="208" cy="70" r="11" fill="#F7CB4D" stroke="#A9782A" stroke-width="1.500"/>'), 62)}`
  /* an arch turned to the road: the near post stands in front of it, the far post behind it, and the road runs through. Origin = middle of the road */
  A.arch = (grapes = 0) => {
    const post = (x, y, h, w) =>
        `<path d="M${x} ${y}V${y - h}" stroke="${K}" stroke-width="${w + 3}" stroke-linecap="round"/><path d="M${x} ${y}V${y - h}" stroke="#B87C46" stroke-width="${w}" stroke-linecap="round"/><path d="M${x - w * 0.22} ${y - 4}V${y - h + 4}" stroke="#D6A263" stroke-width="${w * 0.3}" stroke-linecap="round"/><ellipse cx="${x}" cy="${y + 1}" rx="${w}" ry="2.400" fill="#8E8A80" stroke="#6E685C" stroke-width="1"/>`,
      top = 'M-17 -34C-16 -62 -4 -72 6 -70 15 -68 17 -60 17 -50',
      fl = [
        [-17, -42, '#F27F9B', 4],
        [-13.5, -56, '#fff', 4],
        [-5, -66, '#F5C842', 4.2],
        [6, -70, '#9A86EA', 4],
        [14, -64, '#F27F9B', 3.6],
        [17, -53, '#fff', 3.3],
      ]
    return `<path d="M-22 -4Q-4 -10 24 -7L18 7Q-4 4 -20 9Z" fill="#5A3322" opacity=".16"/>${post(17, -9, 42, 5.5)}<path d="${top}" fill="none" stroke="${K}" stroke-width="8.500"/><path d="${top}" fill="none" stroke="#B87C46" stroke-width="5.500"/><path d="${top}" fill="none" stroke="#4E9E3A" stroke-width="3.400" stroke-dasharray="7 3" stroke-linecap="round"/>${post(-17, 16, 54, 6.5)}<path d="M-17 10Q-22 0 -16 -8T-18 -28" fill="none" stroke="#4E9E3A" stroke-width="2.400" stroke-linecap="round"/><g fill="#7CC05A" stroke="#3F7A2E" stroke-width=".8"><ellipse cx="-21" cy="1" rx="3.400" ry="2.200" transform="rotate(-30 -21 1)"/><ellipse cx="-13" cy="-12" rx="3.400" ry="2.200" transform="rotate(24 -13 -12)"/><ellipse cx="-21" cy="-24" rx="3.400" ry="2.200" transform="rotate(-24 -21 -24)"/></g>${fl.map(([x, y, c, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${I}" stroke-width=".8"/><circle cx="${x}" cy="${y}" r="${r * 0.35}" fill="${c === '#fff' ? '#F5C842' : '#fff'}"/>`).join('')}${
      grapes
        ? [
            [-9, -50],
            [3, -58],
            [11, -52],
          ]
            .map(
              ([x, y]) =>
                `<g fill="#7A5BB0" stroke="#54398A" stroke-width=".6"><circle cx="${x - 2.2}" cy="${y}" r="2.300"/><circle cx="${x + 2.2}" cy="${y}" r="2.300"/><circle cx="${x}" cy="${y + 3.2}" r="2.300"/><circle cx="${x}" cy="${y + 6.4}" r="1.900"/></g>`,
            )
            .join('')
        : ''
    }`
  }
  /* what they say by the hour */
  A.NIGHTTALK = [
    ['Mmf. Is it morning? No? Then I am still asleep.', 'So he giveth his beloved sleep.', 'Psalm 127:2'],
    [
      'I had a dream about clover. You were in it. You had clover.',
      'Weeping may endure for a night, but joy cometh in the morning.',
      'Psalm 30:5',
    ],
    [
      'Shh. Listen. Nothing. Is it not wonderful?',
      'Commune with your own heart upon your bed, and be still.',
      'Psalm 4:4',
    ],
    [
      'You are up late. That is all right. So is He.',
      'He that keepeth Israel shall neither slumber nor sleep.',
      'Psalm 121:4',
    ],
    [
      'I count stars. I get to nine and start again.',
      'He telleth the number of the stars; he calleth them all by their names.',
      'Psalm 147:4',
    ],
  ]
  A.WATCHTALK = [
    'I have the watch tonight. Go to bed. I have got them.',
    'Keeping watch over their flock by night.',
    'Luke 2:8',
  ]
  A.DAWNTALK = [
    [
      'The grass is wet and I am the first one in it.',
      'This is the day which the LORD hath made; we will rejoice and be glad in it.',
      'Psalm 118:24',
    ],
    [
      'Brand new morning. Nobody has used it yet.',
      'They are new every morning: great is thy faithfulness.',
      'Lamentations 3:23',
    ],
    ['You came early. So did the birds.', 'My voice shalt thou hear in the morning, O LORD.', 'Psalm 5:3'],
  ]
  A.ZZ = ['Zzz…', 'Mmf. Clover.', 'Five more minutes…', 'Zzz… baa… zzz.']
})()
