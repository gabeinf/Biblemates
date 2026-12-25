import { PA } from './pa.js'
import { scenery } from './scenery.js'
/* Everything you can place in build mode. Extends PA.D. One tile is 28 x 22 and sits at y 11 to 33 of a 28 x 34 drawing.
   line: drag to lay. flat: sheep walk over it. join: looks at its four neighbors. mk: can be made from wood or stone you gathered. big: [cols, rows].
   price 0: never sold, only found on a season's road (SQL `seasons`) */
;(() => {
  const A = PA,
    D = A.D,
    K = '#5A3322',
    TR = () => scenery
  const flowers = (l) =>
    l
      .map(
        ([x, y, c, r = 3]) =>
          `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.35}" fill="${c === '#fff' ? '#F5C842' : '#fff'}"/>`,
      )
      .join('')
  /* m = neighbor bits: 1 north, 2 east, 4 south, 8 west */
  const round = (m, f) => {
    const a = !(m & 9) ? 7 : 0,
      b = !(m & 3) ? 7 : 0,
      c = !(m & 6) ? 7 : 0,
      d = !(m & 12) ? 7 : 0
    return `<path d="M${a} 11H${28 - b}Q28 11 28 ${11 + b}V${33.4 - c}Q28 33.400 ${28 - c} 33.400H${d}Q0 33.400 0 ${33.4 - d}V${11 + a}Q0 11 ${a} 11Z" fill="${f}"/>`
  }
  const plank = (m) =>
    round(m, '#B9834A') +
    `<g fill="#D6A263"><rect x="1" y="12.500" width="26" height="4.200" rx="1"/><rect x="1" y="18" width="26" height="4.200" rx="1"/><rect x="1" y="23.500" width="26" height="4.200" rx="1"/><rect x="1" y="29" width="26" height="3.600" rx="1"/></g><path d="M10 12.500v4M19 18v4M7 23.500v4M21 29v3.500" stroke="#9A6A38" stroke-width="1.100"/>`
  const brick = (m) =>
    round(m, '#A9573F') +
    `<g fill="#CE7A58">${[
      [1, 12, 8],
      [10.5, 12, 8],
      [20, 12, 7],
      [1, 17.3, 4],
      [6.5, 17.3, 8],
      [16, 17.3, 8],
      [25.5, 17.3, 2],
      [1, 22.6, 8],
      [10.5, 22.6, 8],
      [20, 22.6, 7],
      [1, 27.9, 4],
      [6.5, 27.9, 8],
      [16, 27.9, 8],
      [25.5, 27.9, 2],
    ]
      .map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="4.300" rx=".8"/>`)
      .join('')}</g>`
  const fence = (m) => {
    const e = m & 2,
      w = m & 8,
      s = m & 4,
      lone = !(m & 15),
      rail = (x, y, l) =>
        `<rect x="${x}" y="${y}" width="${l}" height="3.600" fill="#E0B377" stroke="#7B5530" stroke-width="1"/>`
    return (
      (e || lone ? rail(14, 16, lone ? 12 : 14.6) + rail(14, 23, lone ? 12 : 14.6) : '') +
      (w || lone
        ? rail(lone ? 2 : -0.6, 16, lone ? 12 : 14.6) + rail(lone ? 2 : -0.6, 23, lone ? 12 : 14.6)
        : '') +
      (s
        ? `<rect x="12.200" y="17" width="3.600" height="30" fill="#D09C5B" stroke="#7B5530" stroke-width="1"/>`
        : '') +
      `<path d="M10.500 32V12L14 8.500 17.500 12V32Z" fill="#D6A763" stroke="#7B5530" stroke-width="1.200" stroke-linejoin="round"/>`
    )
  }
  const block = (m, cap, face, ln, tex) => {
    const e = m & 2,
      w = m & 8,
      s = m & 4,
      n = m & 1,
      x0 = w ? -0.3 : 6,
      x1 = e ? 28.3 : 22
    return `<ellipse cx="14" cy="32.500" rx="${e && w ? 14 : 10}" ry="2" fill="#0002"/><path d="M${x0} 18H${x1}V32H${x0}Z" fill="${face}" stroke="${ln}" stroke-width="1.200"/>${tex(x0, x1)}<path d="M${x0} 9.500H${x1}V19H${x0}Z" fill="${cap}" stroke="${ln}" stroke-width="1.200" stroke-linejoin="round"/>${s ? `<path d="M7 16H21V32.500H7Z" fill="${cap}"/><path d="M7 19V32.500M21 19V32.500" stroke="${ln}" stroke-width="1.200"/>` : ''}${n ? `<path d="M7.600 7H20.400V12H7.600Z" fill="${cap}"/>` : ''}`
  }
  const wall = (m) =>
    block(
      m,
      '#D3CDC0',
      '#A8A192',
      '#6E685C',
      (a, b) =>
        `<path d="M${a} 25H${b}M${a + 6} 19V25M${b - 6} 19V25M14 25V32" stroke="#857E70" stroke-width="1.200"/>`,
    )
  const hedge = (m) =>
    block(
      m,
      '#7CC05A',
      '#4F9A3C',
      '#2F6B2A',
      (a, b) =>
        `<g fill="#66B04B"><circle cx="${a + 4}" cy="24" r="2.400"/><circle cx="14" cy="28" r="2.400"/><circle cx="${b - 4}" cy="23" r="2.400"/></g>`,
    ) +
    `<g fill="#A2DB7C"><circle cx="10" cy="13" r="1.500"/><circle cx="18" cy="15" r="1.500"/></g><circle cx="15" cy="12" r="1.600" fill="#F7B6C6"/>`
  const J = (f) => ({
    join: 1,
    draw: f,
    get art() {
      return f(10)
    },
  })
  const add = (k, o) => {
    const d = D[k] || (D[k] = {})
    if (o.join) {
      delete d.art
      Object.defineProperty(d, 'art', {
        get() {
          return o.draw(10)
        },
        configurable: true,
      })
      d.draw = o.draw
      d.join = 1
    }
    for (const x in o) if (x !== 'art' && x !== 'draw' && x !== 'join') d[x] = o[x]
    if (!o.join && o.art) d.art = o.art
  }
  add('path', { cat: 0, line: 1, flat: 1, pack: 10, price: 60, mk: { stone: 1 }, tip: 'Sheep use it too' })
  add('plank', {
    name: 'Plank path',
    cat: 0,
    line: 1,
    flat: 1,
    pack: 10,
    price: 60,
    mk: { wood: 1 },
    tip: 'Boards underfoot',
    ...J(plank),
  })
  add('brick', {
    name: 'Brick path',
    cat: 0,
    line: 1,
    flat: 1,
    pack: 10,
    price: 140,
    tip: 'Neat and warm',
    ...J(brick),
  })
  add('fence', { cat: 0, line: 1, pack: 10, price: 120, mk: { wood: 2 }, tip: 'Posts join up', ...J(fence) })
  add('wall', {
    name: 'Stone wall',
    cat: 0,
    line: 1,
    pack: 10,
    price: 200,
    mk: { stone: 2 },
    tip: 'Built to last',
    ...J(wall),
  })
  add('hedge', { name: 'Hedge', cat: 0, line: 1, pack: 10, price: 320, tip: 'Trimmed by goats', ...J(hedge) })
  add('gate', {
    name: 'Garden gate',
    cat: 0,
    flat: 1,
    price: 90,
    tip: 'Sheep walk through',
    art: `<path d="M3 32V8M25 32V8" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M3 32V8M25 32V8" stroke="#D6A763" stroke-width="2.800" stroke-linecap="round"/><path d="M1 9Q14 -5 27 9" fill="none" stroke="${K}" stroke-width="4.500"/><path d="M1 9Q14 -5 27 9" fill="none" stroke="#7CC05A" stroke-width="2.600"/>${flowers(
      [
        [7, 4, '#F27F9B', 2.2],
        [14, 1.5, '#fff', 2.2],
        [21, 4, '#F5C842', 2.2],
      ],
    )}`,
  })
  add('flowers', { cat: 1, price: 30 })
  add('bed', {
    name: 'Flower bed',
    cat: 1,
    price: 55,
    tip: 'Three kinds, one bed',
    art: `<path d="M2 20H26V32H2Z" fill="#7A5230" stroke="${K}" stroke-width="1.300" stroke-linejoin="round"/><path d="M2 27H26V32H2Z" fill="#B87C46" stroke="${K}" stroke-width="1.300"/><g class="pa-sw" style="--d:.2s"><path d="M7 24V16M14 24V14M21 24V16M10.500 25V19M17.500 25V19" stroke="#4F9A3C" stroke-width="1.700"/>${flowers(
      [
        [7, 14, '#F27F9B'],
        [14, 11.5, '#9A86EA', 3.4],
        [21, 14, '#F27F9B'],
        [10.5, 18, '#F5C842', 2.6],
        [17.5, 18, '#fff', 2.6],
      ],
    )}</g>`,
  })
  add('hay', {
    name: 'Hay bale',
    cat: 1,
    price: 40,
    tip: 'A good seat',
    art: `<ellipse cx="14" cy="31" rx="13" ry="2.400" fill="#0002"/><path d="M2 15H26V21H2Z" fill="#F2CF72" stroke="#A9782A" stroke-width="1.300" stroke-linejoin="round"/><path d="M2 21H26V31H2Z" fill="#DDB04E" stroke="#A9782A" stroke-width="1.300" stroke-linejoin="round"/><path d="M8.500 15V31M19.500 15V31" stroke="#B5523E" stroke-width="1.700"/><path d="M11 18h5M4 25h3M12 26h5M22 24h3M22 28h3" stroke="#F8E3A4" stroke-width="1.200" stroke-linecap="round"/>`,
  })
  add('shade', { name: 'Shade tree', cat: 1, price: 160, tip: 'Changes with the seasons', tall: 1, sea: 1 })
  add('scarecrow', { cat: 1, price: 220 })
  add('birdbath', {
    name: 'Birdbath',
    cat: 1,
    price: 240,
    tip: 'Consider the sparrows',
    art: `<ellipse cx="14" cy="31" rx="9" ry="2.300" fill="#0002"/><path d="M10 31L12 19H16L18 31Z" fill="#B9B3A8" stroke="#6E685C" stroke-width="1.300" stroke-linejoin="round"/><path d="M2 13H26Q24 21 14 21T2 13Z" fill="#CFC9BD" stroke="#6E685C" stroke-width="1.300"/><ellipse cx="14" cy="13" rx="12" ry="3.600" fill="#CFC9BD" stroke="#6E685C" stroke-width="1.300"/><ellipse cx="14" cy="13" rx="9.300" ry="2.300" fill="#8FC7EA"/><path d="M18 11Q17 5 21 5T25 9L23 12Z" fill="#6F9DEB" stroke="#39458F" stroke-width="1"/><path d="M25 7l3 .8-3 1z" fill="#F2B632"/><circle cx="22.300" cy="7" r=".8" fill="#2B1B12"/>`,
  })
  add('lantern', { cat: 2, price: 90 })
  add('lamp', {
    name: 'Lamp post',
    cat: 2,
    price: 180,
    tip: 'Lights a wide circle',
    tall: 1,
    art: `<ellipse cx="14" cy="31.500" rx="7" ry="2" fill="#0002"/><path d="M14 31V-4" stroke="#3B4A5A" stroke-width="3.400"/><path d="M9.500 31.500H18.500L16.500 27H11.500Z" fill="#3B4A5A"/><path d="M8 -4H20L18 -16H10Z" fill="#FFE39A" stroke="#3B4A5A" stroke-width="1.700" stroke-linejoin="round"/><path d="M7 -16H21L14 -23Z" fill="#3B4A5A" stroke="#3B4A5A" stroke-width="1.200" stroke-linejoin="round"/><path d="M12.500 -13V-7" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/>`,
  })
  add('bench', { cat: 2, price: 140 })
  add('starlantern', {
    name: 'Star lantern',
    cat: 2,
    price: 0,
    tip: 'Glows after dark',
    art: `<ellipse cx="14" cy="31" rx="7" ry="2" fill="#0002"/><path d="M14 31V11" stroke="${K}" stroke-width="3"/><path d="M14 -2L16.500 3.500L22.600 4.200L18.100 8.300L19.300 14.300L14 11.300L8.700 14.300L9.900 8.300L5.400 4.200L11.500 3.500Z" fill="#FFD66B" stroke="${K}" stroke-width="1.700" stroke-linejoin="round"/><path d="M12.200 5.500L11.700 8" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/>`,
  })
  add('manger', {
    name: 'Manger',
    cat: 1,
    price: 0,
    tip: 'Soft hay inside',
    art: `<ellipse cx="14" cy="31" rx="13" ry="2.400" fill="#0002"/><path d="M8 31L20 21M20 31L8 21" stroke="${K}" stroke-width="4.400" stroke-linecap="round"/><path d="M8 31L20 21M20 31L8 21" stroke="#C98E52" stroke-width="2.200" stroke-linecap="round"/><path d="M2 14Q4 8 8 10Q10 5 14 8Q18 5 20 10Q24 8 26 14Z" fill="#F2CF72" stroke="#A9782A" stroke-width="1.300" stroke-linejoin="round"/><path d="M7 13l2-2M12 12l1-2.500M17 12l-.5-2.500M21.500 13l-1.500-2" stroke="#F8E3A4" stroke-width="1.200" stroke-linecap="round"/><path d="M1 14H27L23.500 24.500H4.500Z" fill="#C98E52" stroke="${K}" stroke-width="1.400" stroke-linejoin="round"/><path d="M2.800 19H25.200" stroke="${K}" stroke-width="1.100"/><path d="M10 13.300H18L19 20Q16.500 18.500 14 20T9 20Z" fill="#fff" stroke="${K}" stroke-width="1.100" stroke-linejoin="round"/>`,
  })
  const big = (k, name, w, h, H, price, tip, art) =>
    (D[k] = { name, cat: 3, big: [w, h], H, price, tip, art })
  big(
    'picnic',
    'Picnic table',
    2,
    1,
    34,
    320,
    'Room for one more',
    `<ellipse cx="28" cy="31" rx="27" ry="3" fill="#0002"/><path d="M12 31L18 12M44 31L38 12" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M12 31L18 12M44 31L38 12" stroke="#C98E52" stroke-width="2.800" stroke-linecap="round"/><path d="M1 22H55V27H1Z" fill="#C98E52" stroke="${K}" stroke-width="1.400"/><path d="M7 7H49V17H7Z" fill="#E0B377" stroke="${K}" stroke-width="1.400" stroke-linejoin="round"/><path d="M18 7H38V17H18Z" fill="#fff"/><path d="M18 7h5v5h-5zM28 7h5v5h-5zM23 12h5v5h-5zM33 12h5v5h-5z" fill="#E0574B"/><path d="M24 8Q28 2 32 8L31 12H25Z" fill="#D9923F" stroke="${K}" stroke-width="1.100"/>`,
  )
  big(
    'arbor',
    'Vine arbor',
    2,
    2,
    70,
    900,
    'Sit under your own vine',
    `<ellipse cx="28" cy="66" rx="29" ry="4" fill="#0002"/><g stroke="${K}" stroke-width="6" stroke-linecap="round"><path d="M6 65V20M50 65V20M10 46V14M46 46V14"/></g><g stroke="#D6A763" stroke-width="3.600" stroke-linecap="round"><path d="M10 46V14M46 46V14M6 65V20M50 65V20"/></g><path d="M12 50H44V55H12Z" fill="#C98E52" stroke="${K}" stroke-width="1.300"/><path d="M14 55v6M42 55v6" stroke="${K}" stroke-width="3"/><path d="M-1 22L4 8H52L57 22Z" fill="#5FA544" stroke="#2F6B2A" stroke-width="1.700" stroke-linejoin="round"/><g fill="#7CC05A"><circle cx="8" cy="14" r="5"/><circle cx="20" cy="11" r="5"/><circle cx="33" cy="12" r="5"/><circle cx="46" cy="13" r="5"/></g>${[
      [8, 25],
      [19, 24],
      [37, 24],
      [48, 25],
    ]
      .map(
        ([x, y]) =>
          `<g fill="#7A5BB0" stroke="#54398A" stroke-width=".7"><circle cx="${x - 2.5}" cy="${y}" r="2.600"/><circle cx="${x + 2.5}" cy="${y}" r="2.600"/><circle cx="${x}" cy="${y + 3.6}" r="2.600"/><circle cx="${x}" cy="${y + 7}" r="2.100"/></g>`,
      )
      .join('')}`,
  )
  big(
    'pool',
    'Lily pond',
    3,
    2,
    46,
    1500,
    'Ducks approve',
    `<path d="M8 6H76Q84 8 83 24T72 44H12Q2 42 1 26T8 6Z" fill="#D9CBA5" stroke="#8A7A55" stroke-width="1.500"/><path d="M12 10H72Q78 12 77 25T68 39H16Q7 37 7 25T12 10Z" fill="#6FB6DE" stroke="#3F86B0" stroke-width="1.400"/><path d="M20 17h14M48 15h10M30 33h16" stroke="#BFE4F6" stroke-width="2" stroke-linecap="round"/><g fill="#5FA544" stroke="#2F6B2A" stroke-width="1"><path d="M20 27a8 4 0 1 1 8 3.500L24 27z"/><path d="M52 26a9 4.500 0 1 1 9 4l-5-4z"/></g>${flowers(
      [
        [25, 23, '#F7B6C6', 3],
        [62, 22, '#fff', 3],
      ],
    )}<g fill="#B9B3A8" stroke="#6E685C" stroke-width="1"><ellipse cx="6" cy="36" rx="5" ry="3.600"/><ellipse cx="79" cy="12" rx="4.500" ry="3.300"/><ellipse cx="74" cy="41" rx="5" ry="3.400"/></g>`,
  )
  big('spring', 'Fountain', 3, 2, 0, 3500, 'Living water', '')
  {
    const s = A.fountain(),
      w = +(/width="([\d.]+)"/.exec(s) || [])[1],
      h = +(/height="([\d.]+)"/.exec(s) || [])[1]
    D.spring.raw = s
    D.spring.rw = w
    D.spring.rh = h
    D.spring.H = Math.round((84 * h) / w)
  }
  A.CATS = ['Paths & fences', 'Garden', 'Lights & seats', 'Big pieces']
  A.PIECES = Object.keys(D).sort((a, b) => D[a].cat - D[b].cat)
  const shade = (s) =>
    TR() && TR().tree
      ? TR().tree(
          0,
          0,
          0.62,
          ...[
            ['#5AA544', '#F6BBCB'],
            ['#4E9E3A', '#6DBB4A'],
            ['#D07A33', '#EDAE55'],
            ['#DDE8EF', '#FFFFFF'],
          ][s],
        )
      : ''
  let season = 0
  A.pieceSea = (s) => (season = s)
  const inner = (k, m) =>
    k === 'shade'
      ? `<ellipse cx="14" cy="31" rx="12" ry="2.600" fill="#0002"/><g transform="translate(14 30)">${shade(season)}</g>`
      : D[k].draw
        ? D[k].draw(m)
        : D[k].art
  /* on the ground: true size, may rise above its tile */
  A.piece = (k, m = 0) =>
    `<svg class="pa" width="28" height="34" viewBox="0 0 28 34" style="overflow:visible;display:block" aria-hidden="true">${inner(k, m)}</svg>`
  A.bigPiece = (k, w) => {
    const d = D[k],
      W = d.big[0] * 28,
      H = d.H
    return d.raw
      ? d.raw
          .replace(/width="[\d.]+"/, `width="${w || W}"`)
          .replace(/height="[\d.]+"/, `height="${((w || W) * H) / W}"`)
          .replace('<svg', '<svg style="overflow:visible;display:block"')
      : `<svg class="pa" width="${w || W}" height="${((w || W) * H) / W}" viewBox="0 0 ${W} ${H}" style="overflow:visible;display:block" aria-hidden="true">${d.art}</svg>`
  }
  /* icon: fits a w x w*34/28 box whatever the piece */
  A.decor = (k, w = 28) => {
    const d = D[k],
      h = (w * 34) / 28
    if (d.big) {
      const W = d.big[0] * 28,
        s = Math.min(w / W, h / d.H)
      return `<svg class="pa" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><foreignObject width="${w}" height="${h}"><div style="display:grid;place-items:center;height:100%">${A.bigPiece(k, W * s)}</div></foreignObject></svg>`
    }
    return `<svg class="pa" width="${w}" height="${h}" viewBox="${d.tall ? (k === 'shade' ? '-10 -14 48 50' : '-9 -25 47 57') : '-1 -3 30 37'}" aria-hidden="true">${inner(k, 10)}</svg>`
  }
})()
