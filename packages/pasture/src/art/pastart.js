import { PA, artCss } from './pa.js'
/* Pasture art: crops (4 growth stages each), produce, seed packets, the silver coin, Barnaby, barn, box, well, cart. All flat SVG, animated with CSS. */
Object.assign(
  PA,
  (() => {
    const INK = '#2B1B12'
    const sw = (s, d = 0, a = 2.4) => `<g class="pa-sw" style="--d:${d}s;--a:${a}deg">${s}</g>`
    const at = (x, y, s, r = 0, k = 1) =>
      `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${s}</g>`
    const G = { d: '#3F7A34', m: '#5FA544', l: '#86C75B' }
    const leaf = (x, y, len, r, c = G.m, o = G.d, w = 0.42) =>
      at(
        x,
        y,
        `<path d="M0 0C${-len * w} ${-len * 0.3} ${-len * w} ${-len * 0.75} 0 ${-len}C${len * w} ${-len * 0.75} ${len * w} ${-len * 0.3} 0 0Z" fill="${c}" stroke="${o}" stroke-width="1.3" stroke-linejoin="round"/><path d="M0 -${len * 0.12}V-${len * 0.72}" stroke="${o}" stroke-width=".8" opacity=".5"/>`,
        r,
      )
    const stem = (d, c = G.d, w = 2.2) =>
      `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`
    const vleaf = (x, y, k, r = 0, c = G.m) =>
      at(
        x,
        y,
        `<path d="M0 7C-3 5-9 6-9 1C-9-2-6-3-5-4C-5-8-2-9 0-8C2-9 5-8 5-4C6-3 9-2 9 1C9 6 3 5 0 7Z" fill="${c}" stroke="${G.d}" stroke-width="1.3" stroke-linejoin="round"/><path d="M0 6V-4M0 2L-5 0M0 2L5 0" stroke="${G.d}" stroke-width=".8" opacity=".5" fill="none"/>`,
        r,
        k,
      )
    /* ---- parts ---- */
    const ear = (x, y, r, c, o, k = 1) =>
      at(
        x,
        y,
        `<path d="M0 -17L-3 -25M0 -17V-27M0 -17L3 -25" stroke="${o}" stroke-width=".9" stroke-linecap="round"/>${[0, 1, 2, 3].map((i) => `<ellipse cx="-2.7" cy="${-i * 4.3 - 1}" rx="2.3" ry="3.5" transform="rotate(-24 -2.7 ${-i * 4.3 - 1})" fill="${c}" stroke="${o}" stroke-width="1"/><ellipse cx="2.7" cy="${-i * 4.3 - 1}" rx="2.3" ry="3.5" transform="rotate(24 2.7 ${-i * 4.3 - 1})" fill="${c}" stroke="${o}" stroke-width="1"/>`).join('')}<ellipse cy="-18.500" rx="2.300" ry="3.600" fill="${c}" stroke="${o}" stroke-width="1"/>`,
        r,
        k,
      )
    const frond = (x, y, h, r, c) =>
      at(
        x,
        y,
        `${stem(`M0 0V${-h}`, G.d, 1.8)}${[0.35, 0.55, 0.75, 0.92].map((f, i) => `<path d="M0 ${-h * f}q-${7 - i} -2 -${8 - i} -${7 - i}M0 ${-h * f}q${7 - i} -2 ${8 - i} -${7 - i}" stroke="${c}" stroke-width="2.600" stroke-linecap="round" fill="none"/>`).join('')}`,
        r,
      )
    const flower5 = (x, y, k, c, o, mid) =>
      at(
        x,
        y,
        `<g class="pa-open">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-3.800" rx="2.900" ry="3.900" transform="rotate(${a})" fill="${c}" stroke="${o}" stroke-width=".9"/>`).join('')}<circle r="1.900" fill="${mid}"/></g>`,
        0,
        k,
      )
    const cuke = (x, y, k = 1, r = 0) =>
      at(
        x,
        y,
        `<path d="M0 0C-4 1-5 5-5 10S-4 21 0 21 5 16 5 10 4 1 0 0Z" fill="#6DB04A" stroke="#336B2C" stroke-width="1.400"/><path d="M-2 5V15" stroke="#B6E08E" stroke-width="1.700" stroke-linecap="round"/><g fill="#336B2C"><circle cx="2" cy="7" r=".7"/><circle cx="1" cy="12" r=".7"/><circle cx="2.500" cy="16" r=".7"/></g>`,
        r,
        k,
      )
    const melon = (x, y, k = 1) =>
      at(
        x,
        y,
        `<ellipse rx="17" ry="14" fill="#8CCB5E" stroke="#2F6B33" stroke-width="1.700"/><path d="M-12 -9Q-15 0-11 10M-5 -13Q-7 0-4 13.500M5 -13Q7 0 4 13.500M12 -9Q15 0 11 10" stroke="#3F8B3F" stroke-width="2.700" fill="none" stroke-linecap="round"/><ellipse cx="-6" cy="-7" rx="3.600" ry="2.200" fill="#fff" opacity=".5" transform="rotate(-28 -6 -7)"/><path d="M0 -14q1-4 5-5" stroke="#5E7F33" stroke-width="2.200" fill="none" stroke-linecap="round"/>`,
        0,
        k,
      )
    const bunch = (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0 -2V-6" stroke="#6B4A2A" stroke-width="1.800"/>${[
          [-5, 2],
          [0, 1],
          [5, 2],
          [-7, 7],
          [-2.4, 7],
          [2.4, 7],
          [7, 7],
          [-4.5, 12],
          [0, 12.5],
          [4.5, 12],
          [-2, 17],
          [2.2, 17],
          [0, 21],
        ]
          .map(
            ([a, b], i) =>
              `<circle cx="${a}" cy="${b}" r="3.500" fill="${i % 3 ? '#8456B8' : '#9A6BCD'}" stroke="#4B2C77" stroke-width="1"/>`,
          )
          .join('')}${[
          [-5.8, 1],
          [-3.2, 6],
          [3.7, 11],
          [1.4, 6],
        ]
          .map(
            ([a, b], i) =>
              `<circle class="pa-gl" style="--d:${i * 0.35}s" cx="${a}" cy="${b}" r="1.100" fill="#fff"/>`,
          )
          .join('')}`,
        0,
        k,
      )
    const pome = (x, y, k = 1, split = 0) =>
      at(
        x,
        y,
        `<path d="M-3 -8l-1.500-5 3 1.600L0-14l1.500 2.600 3-1.600L3-8z" fill="#D9584A" stroke="#7E1F28" stroke-width="1.200" stroke-linejoin="round"/><circle r="9.500" fill="#D8434A" stroke="#7E1F28" stroke-width="1.500"/><ellipse cx="-4" cy="-4" rx="2" ry="3" fill="#fff" opacity=".45" transform="rotate(35 -4 -4)"/>${split ? `<path d="M1 -5Q8 -3 6.500 5Q2 6-1 1Z" fill="#FBE3C4" stroke="#7E1F28" stroke-width="1"/><g fill="#B3122E"><circle cx="3" cy="-2" r="1.300"/><circle cx="5" cy="1" r="1.300"/><circle cx="2.500" cy="1.500" r="1.300"/><circle cx="5" cy="3.800" r="1.100"/></g>` : ''}`,
        0,
        k,
      )
    const figf = (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0 -10C2-6 8-3 8 3.500A8 7.500 0 0 1-8 3.500C-8-3-2-6 0-10Z" fill="#7C4A86" stroke="#3F2149" stroke-width="1.500" stroke-linejoin="round"/><path d="M-3 -3Q-5 2-3.500 7M2.500 -3.500Q4 2 3 8" stroke="#A779B0" stroke-width="1.200" fill="none" stroke-linecap="round"/><path d="M0 -10V-13" stroke="#5E7F33" stroke-width="2" stroke-linecap="round"/>`,
        0,
        k,
      )
    const flobe = (x, y, k, r) =>
      at(
        x,
        y,
        `<path d="M0 6C-2 3-8 6-8 1C-8-2-5-2-4-3C-6-7-3-10-1-7C-1-11 3-11 2-7C5-9 7-6 4-3C6-2 9-1 8 2C7 6 2 3 0 6Z" fill="${G.m}" stroke="${G.d}" stroke-width="1.300" stroke-linejoin="round"/><path d="M0 5V-5" stroke="${G.d}" stroke-width=".8" opacity=".5"/>`,
        r,
        k,
      )
    /* ---- crops. price in coins, n = nights to first pick, sell = per pick, re = nights between picks, picks = how many picks (0 = forever) ---- */
    const C = {
      wheat: {
        name: 'Wheat',
        price: 10,
        n: 1,
        sell: 14,
        ch: 1,
        bg: '#FFF0C4',
        tip: 'Small, quick, honest. Back by morning.',
        mid: () =>
          [-13, -5, 4, 13]
            .map((d, i) =>
              sw(
                stem(`M${32 + d * 0.6} 62Q${32 + d * 0.8} 46 ${32 + d} 36`, '#6E9E3C', 2.2) +
                  ear(32 + d, 37, d * 0.6, '#A9CC62', '#5C8A34', 0.72),
                i * 0.12,
              ),
            )
            .join(''),
        ripe: () =>
          [-19, -10, 0, 10, 19]
            .map((d, i) =>
              sw(
                stem(`M${32 + d * 0.45} 62Q${32 + d * 0.7} 44 ${32 + d} 31`, '#C99A35', 2.3) +
                  leaf(32 + d * 0.5, 56, 13, d < 0 ? -48 : 48, '#D9B650', '#A97B22', 0.24) +
                  ear(32 + d, 32, d * 0.75, '#F7CB4D', '#B27A1C', 0.95),
                i * 0.14,
                3.4,
              ),
            )
            .join(''),
      },
      carrot: {
        name: 'Carrot',
        price: 20,
        n: 2,
        sell: 34,
        ch: 1,
        bg: '#FFE1C4',
        tip: 'A tidy little earner. My lunch, some days.',
        mid: () => [-26, 0, 26].map((r, i) => sw(frond(32, 62, 24, r, G.l), i * 0.12)).join(''),
        ripe: () =>
          `<g class="pa-peek"><path d="M22 63Q22 50 32 50T42 63Z" fill="#F28A35" stroke="#A8501A" stroke-width="1.500"/><path d="M26 56h5M34 59h5" stroke="#A8501A" stroke-width="1.200" stroke-linecap="round"/>${[-42, -20, 0, 20, 42].map((r, i) => sw(frond(32, 51, i === 2 ? 36 : 31, r, i % 2 ? G.l : '#74B84F'), i * 0.1, 3)).join('')}</g>`,
      },
      flax: {
        name: 'Flax',
        price: 30,
        n: 3,
        sell: 51,
        ch: 1,
        bg: '#DCE8FB',
        tip: 'Blue as morning. Weavers in town ask for it by name.',
        mid: () =>
          [-14, -5, 4, 13]
            .map((d, i) =>
              sw(
                stem(`M${32 + d * 0.5} 62L${32 + d} 36`, G.m, 1.7) +
                  leaf(32 + d * 0.75, 50, 8, -60, G.l, G.d, 0.26) +
                  leaf(32 + d * 0.8, 46, 8, 60, G.l, G.d, 0.26) +
                  `<circle cx="${32 + d}" cy="35" r="2.300" fill="#8FB4EC" stroke="#3E5FA8" stroke-width=".9"/>`,
                i * 0.13,
              ),
            )
            .join(''),
        ripe: () =>
          [
            [-20, 30],
            [-12, 20],
            [-3, 28],
            [5, 14],
            [13, 25],
            [21, 33],
          ]
            .map(([d, y], i) =>
              sw(
                stem(`M${32 + d * 0.4} 62Q${32 + d * 0.7} 45 ${32 + d} ${y + 2}`, G.m, 1.7) +
                  leaf(32 + d * 0.62, 50, 9, -55, G.l, G.d, 0.26) +
                  leaf(32 + d * 0.75, 42, 8, 55, G.l, G.d, 0.26) +
                  flower5(32 + d, y, 1.05, '#6F9DEB', '#33559E', '#FFE27A'),
                i * 0.15,
                3.6,
              ),
            )
            .join(''),
      },
      cucumber: {
        name: 'Cucumber',
        price: 50,
        n: 3,
        sell: 28,
        re: 2,
        picks: 4,
        ch: 2,
        bg: '#E2F3CF',
        tip: 'Plant once, pick four times. Generous little vine.',
        frame: () => stem('M14 62L32 12L50 62M20 45H44', '#A97745', 2.8),
        mid() {
          return (
            this.frame() +
            sw(vleaf(24, 46, 0.9, -15) + vleaf(38, 40, 0.85, 18, G.l) + vleaf(30, 28, 0.75, 0), 0, 1.6)
          )
        },
        ripe() {
          return (
            this.frame() +
            sw(
              vleaf(19, 50, 0.95, -20) +
                vleaf(45, 48, 0.95, 20, G.l) +
                vleaf(25, 34, 0.95, -8, G.l) +
                vleaf(39, 32, 0.9, 14) +
                vleaf(32, 18, 0.9, 0),
              0,
              1.4,
            ) +
            [
              [24, 38, 0],
              [41, 38, 0.3],
              [33, 25, 0.6],
            ]
              .map(([x, y, d]) => `<g class="pa-hang" style="--d:${d}s">${cuke(x, y, 0.92)}</g>`)
              .join('') +
            flower5(47, 38, 0.72, '#FFD94E', '#B58A16', '#F0A93A')
          )
        },
      },
      melon: {
        name: 'Melon',
        price: 80,
        n: 6,
        sell: 145,
        ch: 2,
        bg: '#DFF2D0',
        tip: 'Slow and round. One in ten grows giant and sells for double.',
        mid: () =>
          sw(vleaf(18, 54, 1.05, -24) + vleaf(46, 54, 1.05, 24, G.l) + vleaf(32, 46, 1.1, 0), 0, 1.5) +
          flower5(32, 58, 0.8, '#FFD94E', '#B58A16', '#F0A93A'),
        ripe: () =>
          sw(
            vleaf(12, 46, 1.15, -30) +
              vleaf(52, 46, 1.15, 30, G.l) +
              vleaf(24, 36, 1, -10, G.l) +
              vleaf(42, 36, 1, 12),
            0,
            1.6,
          ) + `<g class="pa-wob">${melon(32, 49, 1.12)}</g>`,
      },
      grapes: {
        name: 'Grapes',
        price: 120,
        n: 5,
        sell: 45,
        re: 2,
        picks: 6,
        ch: 3,
        bg: '#EADDF7',
        tip: 'A vine takes its time, then feeds you six times over.',
        frame: () =>
          stem('M12 62V16M52 62V16', '#8A5E38', 3.6) +
          stem('M8 20H56', '#A97745', 2.6) +
          stem('M32 62Q28 44 32 21', '#7A5230', 3),
        mid() {
          return (
            this.frame() +
            sw(vleaf(22, 22, 1, -14) + vleaf(42, 22, 1, 14, G.l) + vleaf(32, 17, 0.95, 0), 0, 1.4)
          )
        },
        ripe() {
          return (
            this.frame() +
            [
              [21, 29, 0],
              [43, 29, 0.4],
            ]
              .map(([x, y, d]) => `<g class="pa-hang" style="--d:${d}s">${bunch(x, y, 1)}</g>`)
              .join('') +
            sw(
              vleaf(14, 20, 1, -20, G.l) +
                vleaf(27, 18, 1.05, -6) +
                vleaf(38, 18, 1.05, 8, G.l) +
                vleaf(50, 20, 1, 20),
              0,
              1.4,
            )
          )
        },
      },
      pomegranate: {
        name: 'Pomegranate',
        price: 200,
        n: 8,
        sell: 320,
        ch: 3,
        bg: '#FBD9D6',
        tip: 'The priciest thing on the cart, if you can wait for it.',
        mid: () =>
          stem('M32 62V42', '#7A5230', 4) +
          sw(
            `<path d="M32 18C18 18 14 30 18 38S46 46 47 36 46 18 32 18Z" fill="${G.m}" stroke="${G.d}" stroke-width="1.500"/>${leaf(26, 34, 9, -30, G.l)}${leaf(38, 30, 9, 30, G.l)}`,
            0,
            1.5,
          ),
        ripe: () =>
          stem('M32 62V40M32 48L22 38M32 46L42 36', '#7A5230', 4.2) +
          sw(
            `<path d="M32 4C16 2 6 14 9 26S20 44 32 43 54 38 55 26 48 5 32 4Z" fill="${G.m}" stroke="${G.d}" stroke-width="1.600"/><path d="M14 20q4-9 13-11" stroke="${G.l}" stroke-width="4" stroke-linecap="round" fill="none"/>${leaf(30, 20, 9, -30, G.l)}${leaf(46, 22, 9, 30, G.l)}`,
            0,
            1.5,
          ) +
          [
            [19, 27, 0.86, 0, 0],
            [33, 33, 1, 1, 0.3],
            [46, 28, 0.86, 0, 0.6],
          ]
            .map(([x, y, k, s, d]) => `<g class="pa-hang" style="--d:${d}s">${pome(x, y, k, s)}</g>`)
            .join(''),
      },
      fig: {
        name: 'Fig tree',
        price: 320,
        n: 10,
        sell: 70,
        re: 3,
        picks: 0,
        ch: 4,
        bg: '#E9DCEB',
        tip: 'Never needs replanting. Sit under it awhile.',
        mid: () =>
          stem('M32 62V36M32 48L24 38M32 46L41 37', '#8C7258', 3.6) +
          sw(flobe(24, 34, 1.05, -18) + flobe(41, 33, 1.05, 18) + flobe(32, 26, 1.15, 0), 0, 1.8),
        ripe: () =>
          stem('M32 62Q30 50 32 38M32 50L18 36M32 47L47 35', '#8C7258', 5) +
          sw(
            flobe(14, 32, 1.25, -30) +
              flobe(50, 31, 1.25, 30) +
              flobe(22, 20, 1.3, -14) +
              flobe(43, 19, 1.3, 14) +
              flobe(32, 12, 1.35, 0) +
              flobe(32, 28, 1.2, 4),
            0,
            1.7,
          ) +
          [
            [18, 40, 0.72, 0],
            [33, 40, 0.8, 0.3],
            [47, 39, 0.72, 0.6],
          ]
            .map(([x, y, k, d]) => `<g class="pa-hang" style="--d:${d}s">${figf(x, y, k)}</g>`)
            .join(''),
      },
    }
    const ORDER = Object.keys(C).sort((a, b) => C[a].price - C[b].price)
    const seedCol = {
      wheat: '#E2B24A',
      carrot: '#B98350',
      flax: '#7A5230',
      cucumber: '#F2E6C0',
      melon: '#4A3626',
      grapes: '#6B4A2A',
      pomegranate: '#C2414B',
      fig: '#D9B25A',
    }
    /* plant drawing in a 64 x 72 box, ground line at y 62. stage 0 sown, 1 sprout, 2 growing, 3 ripe */
    const plant = (id, st) => {
      const c = C[id]
      if (id === 'mixed') st = 0
      if (st === 0)
        return [
          [22, 60],
          [32, 62],
          [42, 60],
          [27, 65],
          [37, 65],
        ]
          .map(
            ([x, y], i) =>
              `<ellipse class="pa-drop" style="--d:${i * 0.05}s" cx="${x}" cy="${y}" rx="2.100" ry="1.600" fill="${Array.isArray(seedCol[id]) ? seedCol[id][i] : seedCol[id]}" stroke="#4A301A" stroke-width=".8"/>`,
          )
          .join('')
      if (st === 1)
        return [
          [21, 0.75, 0],
          [33, 1, 0.15],
          [44, 0.8, 0.3],
        ]
          .map(
            ([x, k, d]) =>
              `<g class="pa-grow" style="--d:${d}s">${sw(stem(`M${x} 63V${63 - 10 * k}`, G.m, 2) + leaf(x, 63 - 9 * k, 9 * k, -52, G.l) + leaf(x, 63 - 9 * k, 9 * k, 52, G.l), d, 4)}</g>`,
          )
          .join('')
      return `<g class="pa-grow">${st === 4 ? c.ripe().split('<g class="pa-hang"')[0] : st === 2 ? c.mid() : c.ripe()}</g>`
    }
    const plantSvg = (id, st, w = 64) =>
      `<svg class="pa" width="${w}" height="${(w * 72) / 64}" viewBox="0 0 64 72" aria-hidden="true">${plant(id, st)}</svg>`
    /* picked produce in a 40 x 40 box */
    const P = {
      wheat: () =>
        [-9, -3, 3, 9]
          .map(
            (d) =>
              stem(`M${20 + d * 0.1} 36L${20 + d} 18`, '#C99A35', 2) +
              ear(20 + d, 19, d * 2.2, '#F7CB4D', '#B27A1C', 0.72),
          )
          .join('') +
        `<rect x="14.500" y="25" width="11" height="4.500" rx="2" fill="#C8553D" stroke="#7B2C1E" stroke-width="1.200"/>`,
      carrot: () =>
        at(
          20,
          15,
          `<g transform="translate(0 -1)">${frond(0, 0, 12, -26, G.l)}${frond(0, 0, 14, 0, '#74B84F')}${frond(0, 0, 12, 26, G.l)}</g><path d="M-7.500 1Q0-4 7.500 1Q6 14 0 23Q-6 14-7.500 1Z" fill="#F28A35" stroke="#A8501A" stroke-width="1.600" stroke-linejoin="round"/><path d="M-5 5h5M1 10h4M-3 14h3" stroke="#A8501A" stroke-width="1.200" stroke-linecap="round"/><path d="M-4 2q3-2 6-1" stroke="#FFC08A" stroke-width="1.600" stroke-linecap="round" fill="none"/>`,
          24,
        ),
      flax: () =>
        [
          [-9, 14],
          [0, 9],
          [9, 14],
          [-4, 18],
          [5, 18],
        ]
          .map(
            ([d, y]) =>
              stem(`M20 36L${20 + d} ${y}`, G.m, 1.6) +
              flower5(20 + d, y, 1.05, '#6F9DEB', '#33559E', '#FFE27A'),
          )
          .join('') +
        `<rect x="15" y="27" width="10" height="4" rx="2" fill="#F2E3C2" stroke="#8A6A3A" stroke-width="1"/>`,
      cucumber: () => cuke(27, 4, 1.45, 38),
      melon: () => melon(20, 22, 0.98),
      grapes: () => vleaf(20, 8, 0.95) + bunch(20, 12, 1.05),
      pomegranate: () => pome(20, 24, 1.45, 1),
      fig: () => figf(20, 23, 1.55),
    }
    const produce = (id, w = 26) =>
      `<svg class="pa" width="${w}" height="${w}" viewBox="0 0 40 40" aria-hidden="true">${P[id]()}</svg>`
    const packet = (id, w = 30, small) =>
      small
        ? `<svg class="pa" width="${w}" height="${w * 1.2}" viewBox="0 0 40 48" aria-hidden="true"><path d="M5 8L8 5l3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3V43a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z" fill="#FFF7E4" stroke="#8A6A3A" stroke-width="3" stroke-linejoin="round"/><g transform="translate(4 11) scale(.8)">${P[id](small)}</g></svg>`
        : `<svg class="pa" width="${w}" height="${w * 1.2}" viewBox="0 0 40 48" aria-hidden="true"><path d="M5 8L8 5l3 3 3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3V43a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z" fill="#FFF7E4" stroke="#8A6A3A" stroke-width="1.700" stroke-linejoin="round"/><rect x="5.900" y="13" width="28.200" height="24" fill="${C[id].bg}"/><path d="M5.900 13H34.100M5.900 37H34.100" stroke="#8A6A3A" stroke-width="1" opacity=".45"/><g transform="translate(9 14) scale(.55)">${P[id]()}</g><path d="M13 41.500H27" stroke="#C9AE7C" stroke-width="2" stroke-linecap="round"/></svg>`
    /* silver coin: a wheat ear struck into it. .spin turns, plain has a glint sweep */
    let cid = 0
    const coin = (w = 14, cls = '') => {
      const i = 'pc' + ++cid
      return `<svg class="coin ${cls}" width="${w}" height="${w}" viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="${i}"><circle cx="20" cy="20" r="17"/></clipPath></defs><g class="cf"><circle cx="20" cy="21.500" r="17.500" fill="#77859A"/><circle cx="20" cy="19.500" r="17.500" fill="#DCE4EC" stroke="#66748A" stroke-width="2.200"/><circle cx="20" cy="19.500" r="13" fill="#C3CEDA" stroke="#97A5B7" stroke-width="1.300"/><path d="M9.500 15A12 12 0 0 1 18 7.700" stroke="#fff" stroke-width="2.600" stroke-linecap="round" fill="none"/><g stroke="#66748A" stroke-width="1.400" fill="#F4F8FB" stroke-linejoin="round"><path d="M20 29V15" stroke-linecap="round" stroke-width="2"/><ellipse cx="16" cy="22.500" rx="2.500" ry="4" transform="rotate(-34 16 22.500)"/><ellipse cx="24" cy="22.500" rx="2.500" ry="4" transform="rotate(34 24 22.500)"/><ellipse cx="16.400" cy="16.500" rx="2.500" ry="4" transform="rotate(-34 16.400 16.500)"/><ellipse cx="23.600" cy="16.500" rx="2.500" ry="4" transform="rotate(34 23.600 16.500)"/><ellipse cx="20" cy="12" rx="2.400" ry="4"/></g><g clip-path="url(#${i})"><rect class="cg" x="-14" y="-6" width="9" height="54" fill="#fff" opacity=".75" transform="rotate(24 20 20)"/></g></g></svg>`
    }
    /* ---- Barnaby, the barn donkey, in Woolly's 200 box and ink ---- */
    const S = `stroke="${INK}" stroke-width="3.600" stroke-linejoin="round" stroke-linecap="round"`
    const barnaby = ({ night = 0, cls = '' } = {}) => {
      const F = '#A2958F',
        D = '#877A75',
        L = '#EFE3D5',
        M = '#54423F'
      const earG = (s) =>
        `<g transform="translate(${s < 0 ? 66 : 134} 62)"><g class="bn-ear ${s < 0 ? 'l' : 'r'}"><g transform="rotate(${s * 30})"><path d="M-12 6C-17-14-11-42 0-46C11-42 17-14 12 6Z" fill="${F}" ${S}/><path d="M-6 0C-8-14-5-30 0-35C5-30 8-14 6 0Z" fill="#E9B7A8"/></g></g></g>`
      const eye = (x) =>
        `<ellipse cx="${x}" cy="91" rx="13.500" ry="13" fill="#CDC2BA"/><g class="bn-eye"><ellipse cx="${x}" cy="92" rx="6" ry="8" fill="${INK}"/><circle cx="${x + 2}" cy="88.500" r="2.300" fill="#fff"/><circle cx="${x - 2}" cy="95.500" r="1.100" fill="#fff" opacity=".7"/></g><path class="bn-smile" d="M${x - 7} 94q7-9 14 0" fill="none" stroke="${INK}" stroke-width="3.600" stroke-linecap="round"/><path d="M${x - 8} ${x < 100 ? 77 : 74.5}q8-5 16 ${x < 100 ? -2.5 : 2.5}" fill="none" stroke="${M}" stroke-width="3.200" stroke-linecap="round"/>`
      const hat = night
        ? `<g class="bn-hat"><path d="M66 52Q74 18 108 14Q140 12 152 44Q140 34 130 40Q136 46 134 52Z" fill="#6C7BD9" ${S}/><path d="M84 30l6 5M104 22l3 7M122 24l-1 7" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/><rect x="61" y="46" width="78" height="13" rx="6.500" fill="#EDEBFA" ${S}/><circle cx="154" cy="48" r="8" fill="#EDEBFA" ${S}/></g>`
        : `<g class="bn-hat"><path d="M72 46Q74 14 100 14T128 46Z" fill="#EFC564" ${S}/><path d="M73 37Q100 45 127 37L128 47Q100 54 72 47Z" fill="#3F8F86"/><path d="M50 50Q100 34 150 50Q152 58 142 58Q100 48 58 58Q48 58 50 50Z" fill="#F6D480" ${S}/><path d="M84 22q5-4 10-4M64 52q10-3 18-4M118 48q10 1 18 4" stroke="#C99233" stroke-width="2.200" stroke-linecap="round" fill="none"/></g>`
      return `<svg class="bn ${cls}" viewBox="0 0 200 200" aria-hidden="true"><ellipse cx="100" cy="190" rx="54" ry="7" fill="#0003"/>
 <g class="bn-tail"><path d="M140 158Q166 156 164 134" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M140 158Q166 156 164 134" fill="none" stroke="${F}" stroke-width="4" stroke-linecap="round"/><path d="M157 136Q154 118 166 112Q174 124 170 138Z" fill="${M}" ${S}/></g>
 <g class="bn-body"><path d="M58 150C56 124 74 114 100 114S144 124 142 150C141 172 130 182 100 182S59 172 58 150Z" fill="${F}" ${S}/><path d="M76 156C76 142 86 136 100 136S124 142 124 156 116 180 100 180 76 170 76 156Z" fill="${L}"/>
 <path d="M66 164V186H90V164" fill="${F}" ${S}/><path d="M110 164V186H134V164" fill="${F}" ${S}/><path d="M66 178H90V188H66ZM110 178H134V188H110Z" fill="${M}" ${S}/>
 <path d="M66 126Q96 150 136 162" fill="none" stroke="#6E4527" stroke-width="6"/><g><path d="M120 150h28v22a5 5 0 0 1-5 5h-18a5 5 0 0 1-5-5z" fill="#B87C46" ${S}/><path d="M119 150h30v9q-15 7-30 0z" fill="#D29A5E" ${S}/><circle cx="134" cy="162" r="2.600" fill="#F6D480" stroke="${INK}" stroke-width="1.500"/></g></g>
 <g class="bn-head">${earG(-1)}${earG(1)}
 <path d="M68 128Q100 148 132 128L136 138Q118 150 104 148L100 162L92 148Q76 148 64 138Z" fill="#3F8F86" ${S}/><path d="M78 139q4 2 8 3M112 143q6-1 10-3" stroke="#BFE3DB" stroke-width="2.600" stroke-linecap="round"/>
 <path d="M100 44C138 44 151 68 149 94C147 124 126 138 100 138S53 124 51 94C49 68 62 44 100 44Z" fill="${F}" ${S}/>
 <path d="M64 110Q68 124 78 130" stroke="${D}" stroke-width="4" stroke-linecap="round" fill="none" opacity=".5"/>
 ${eye(77)}${eye(123)}<ellipse cx="60" cy="107" rx="7.500" ry="5" fill="#EE8F86" opacity=".65"/><ellipse cx="140" cy="107" rx="7.500" ry="5" fill="#EE8F86" opacity=".65"/>
 <path d="M100 100C120 100 133 106 133 118S118 136 100 136 67 130 67 118 80 100 100 100Z" fill="${L}" ${S} stroke-width="3"/><ellipse cx="88" cy="111" rx="3.200" ry="2.500" fill="#8A6A5E"/><ellipse cx="112" cy="111" rx="3.200" ry="2.500" fill="#8A6A5E"/>
 <path class="bn-m0" d="M88 122q12 8 24 0" fill="none" ${S} stroke-width="3"/><path class="bn-m1" d="M88 121q12-2 24 0q-2 11-12 11t-12-11z" fill="#8C3F3F" ${S} stroke-width="3"/>
 <g class="bn-straw"><path d="M111 124Q130 126 146 116" fill="none" stroke="#C99A35" stroke-width="3" stroke-linecap="round"/>${ear(145, 117, 62, '#F7CB4D', '#B27A1C', 1.05)}</g>
 <path d="M84 50Q88 70 96 76Q96 66 101 78Q105 66 108 74Q114 66 116 50Z" fill="${M}" ${S}/>${hat}</g></svg>`
    }
    /* half-door view for the barn */
    const barnFace = () => barnaby().replace('viewBox="0 0 200 200"', 'viewBox="40 40 120 120"')
    /* ---- barn, 150 x 150, ground y 142. fixed = repainted ---- */
    const barn = (fixed) => {
      const W = fixed ? '#C65B42' : '#B4785A',
        Wd = fixed ? '#A9462F' : '#996148',
        R = fixed ? '#5B4C58' : '#7A6757',
        T = '#F3E6CC',
        K = '#5A3322'
      return `<svg viewBox="0 0 150 150" width="150" height="150" aria-hidden="true"><ellipse cx="80" cy="142" rx="68" ry="7" fill="#1d3b10" opacity=".22"/>
 <path d="M16 142V74L34 44L75 20L116 44L134 74V142Z" fill="${W}"/><path d="M104 38L116 44L134 74V142H104Z" fill="#000" opacity=".07"/>
 <g stroke="${Wd}" stroke-width="1.600">${[28, 40, 52, 64, 86, 98, 110, 122].map((x) => `<path d="M${x} ${x < 34 || x > 116 ? 78 : 54}V142"/>`).join('')}</g>
 ${fixed ? '' : `<g fill="#D9A877" stroke="#8A5A36" stroke-width="1.200"><rect x="20" y="96" width="20" height="8" rx="1" transform="rotate(-7 30 100)"/><rect x="112" y="116" width="19" height="8" rx="1" transform="rotate(6 121 120)"/></g><g fill="#6F4A2B"><circle cx="23" cy="101.500" r="1"/><circle cx="37" cy="99" r="1"/><circle cx="115" cy="119" r="1"/><circle cx="128" cy="121" r="1"/></g>`}
 <path d="M10 78L30 41L75 14L120 41L140 78" fill="none" stroke="${R}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 74L31 39L75 12.500L119 39" fill="none" stroke="#fff" stroke-width="2" opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
 ${fixed ? '' : `<rect x="96" y="22" width="15" height="11" rx="1.500" fill="#C9B08A" stroke="#6F5A3E" stroke-width="1.200" transform="rotate(31 103 27)"/>`}
 <g class="vane"><path d="M75 13V-2" stroke="${K}" stroke-width="2"/><g class="vn"><path d="M64 -3H88M88 -3l-5-3v6z" stroke="${K}" stroke-width="1.700" fill="${K}"/><g fill="#FFF8E8" stroke="${K}" stroke-width="1.300"><circle cx="72" cy="-10" r="4"/><circle cx="77" cy="-11" r="4"/></g><circle cx="82" cy="-10" r="2.700" fill="${K}"/></g></g>
 <circle cx="75" cy="50" r="12" fill="#4A2B1C"/><path d="M64 54Q75 45 86 54A12 12 0 0 1 64 54Z" fill="#E8BE5B"/><path d="M67 53l-3-3M72 50l-1-4M79 50l2-4M83 53l3-2" stroke="#E8BE5B" stroke-width="1.700" stroke-linecap="round"/><circle cx="75" cy="50" r="12" fill="none" stroke="${T}" stroke-width="3.400"/>
 <rect x="42" y="80" width="66" height="62" fill="#3B2116"/><rect x="42" y="80" width="66" height="62" fill="#F2A64A" opacity=".28"/>
 <path d="M42 142V118Q60 100 78 112T108 108V142Z" fill="#E2B65A"/><path d="M50 118l8-4M66 114l7 3M86 116l8-4" stroke="#BD8E33" stroke-width="2" stroke-linecap="round"/><path d="M58 80V92M92 80V90" stroke="#2A160D" stroke-width="2"/>
 <g><rect x="42" y="112" width="66" height="30" fill="${Wd}"/><path d="M44 114L106 140M106 114L44 140" stroke="${T}" stroke-width="3"/><rect x="43" y="113" width="64" height="28" fill="none" stroke="${T}" stroke-width="3.200"/></g>
 <g class="dl"><rect x="23" y="80" width="19" height="32" fill="${Wd}" stroke="${T}" stroke-width="2.800"/></g><g class="dr2"><rect x="108" y="80" width="19" height="32" fill="${Wd}" stroke="${T}" stroke-width="2.800"/></g>
 <path d="M40 79H110" stroke="${T}" stroke-width="4" stroke-linecap="round"/>
 <g transform="translate(121 64)"><path d="M0-6V0" stroke="${K}" stroke-width="2"/><rect x="-5" y="0" width="10" height="12" rx="2.500" fill="#FFD66B" stroke="${K}" stroke-width="1.800"/><path d="M-6 0H6" stroke="${K}" stroke-width="2.600" stroke-linecap="round"/></g>
 <g><ellipse cx="13" cy="136" rx="13" ry="8" fill="#E2B65A"/><path d="M3 134q10-6 20 0M5 139q8-4 17 0" stroke="#BD8E33" stroke-width="1.500" fill="none"/></g></svg>`
    }
    /* market box, 60 x 52 */
    const box = (n = 0) =>
      `<svg viewBox="0 0 60 52" width="60" height="52" aria-hidden="true"><ellipse cx="32" cy="47" rx="27" ry="4.500" fill="#1d3b10" opacity=".22"/><rect x="6" y="15" width="48" height="9" fill="#4A2E1A"/><g class="bxin"></g><rect x="5" y="21" width="50" height="25" rx="2.500" fill="#C98E52" stroke="#6F4524" stroke-width="2"/><path d="M6 29.500H54M6 38H54" stroke="#8E5D31" stroke-width="1.600"/><rect x="5" y="21" width="6" height="25" fill="#A96F3A" stroke="#6F4524" stroke-width="1.600"/><rect x="49" y="21" width="6" height="25" fill="#A96F3A" stroke="#6F4524" stroke-width="1.600"/><g transform="translate(20 23) scale(.5)">${coin(40).replace(/<svg[^>]*>|<\/svg>/g, '')}</g><g class="lid"><path d="M3 20L8 9H52L57 20Z" fill="#DDA766" stroke="#6F4524" stroke-width="2" stroke-linejoin="round"/><path d="M10 14.500H50" stroke="#B98347" stroke-width="1.600"/><rect x="26" y="17" width="8" height="6" rx="1.500" fill="#F2C94C" stroke="#6F4524" stroke-width="1.500"/></g></svg>`
    const well = (full) =>
      `<svg viewBox="0 0 62 78" width="62" height="78" aria-hidden="true"><ellipse cx="33" cy="72" rx="27" ry="5" fill="#1d3b10" opacity=".22"/><path d="M12 48V20M50 48V20" stroke="#8A5E38" stroke-width="4.500" stroke-linecap="round"/><ellipse cx="31" cy="48" rx="23" ry="7.500" fill="#8E98A0"/><ellipse cx="31" cy="48.500" rx="18" ry="5" fill="${full ? '#5FB4E5' : '#43505B'}"/>${full ? '<path class="pa-rip" d="M20 48q5-2 10 0t10 0" stroke="#D6F0FF" stroke-width="1.500" fill="none" stroke-linecap="round"/>' : ''}<path d="M8 48V66Q31 78 54 66V48Q31 60 8 48Z" fill="#B4BCC2" stroke="#6D7780" stroke-width="1.700"/><path d="M8 57Q31 69 54 57M20 53V61M37 55V64M29 64V72M45 61V68M14 60V67" stroke="#7F8A93" stroke-width="1.500" fill="none"/><path d="M31 21V${full ? 34 : 42}" stroke="#D9C49A" stroke-width="1.700"/><path d="M26 ${full ? 34 : 42}h10l-1.500 9h-7z" fill="#B87C46" stroke="#6F4524" stroke-width="1.500"/><path d="M4 23L31 4L58 23Z" fill="#C65B42" stroke="#7B3524" stroke-width="2" stroke-linejoin="round"/><path d="M14 19L31 7.500" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/></svg>`
    /* Barnaby hauling the box to market, side view facing left */
    const cart = (
      back = 0,
    ) => `<svg viewBox="0 0 120 60" width="120" height="60" aria-hidden="true"><ellipse cx="60" cy="56" rx="54" ry="3.600" fill="#0003"/><path d="M44 36H74" stroke="#7A5230" stroke-width="3.500"/><g><path d="M70 24H114L110 42H74Z" fill="#C98E52" stroke="#6F4524" stroke-width="2" stroke-linejoin="round"/><path d="M72 30H112M73 36H111" stroke="#8E5D31" stroke-width="1.500"/>${back ? `<g transform="translate(80 10) scale(.6)">${coin(40).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>` : `<circle cx="80" cy="21" r="5" fill="#F28A35"/><circle cx="90" cy="19" r="6" fill="#8CCB5E" stroke="#2F6B33" stroke-width="1.200"/><circle cx="101" cy="21" r="5" fill="#F7CB4D"/>`}</g><g class="whl"><circle cx="92" cy="46" r="9.500" fill="#E3C08C" stroke="#6F4524" stroke-width="2.600"/><path d="M92 37V55M83 46H101M85.600 39.600L98.400 52.400M98.400 39.600L85.600 52.400" stroke="#6F4524" stroke-width="1.500"/></g>
 <g class="lg a" style="transform-origin:24px 40px"><rect x="22" y="38" width="4.500" height="17" rx="2" fill="#877A75"/></g><g class="lg b" style="transform-origin:47px 40px"><rect x="45" y="38" width="4.500" height="17" rx="2" fill="#877A75"/></g><g class="bd"><rect x="18" y="24" width="35" height="19" rx="9.500" fill="#A2958F" stroke="${INK}" stroke-width="1.700"/><path d="M23 31L12 17" stroke="#A2958F" stroke-width="11" stroke-linecap="round"/><path d="M14 9L18-2L21 9ZM10 9L10-3L15 7Z" fill="#A2958F" stroke="${INK}" stroke-width="1.400"/><ellipse cx="10" cy="15" rx="9" ry="7.500" fill="#A2958F" stroke="${INK}" stroke-width="1.600"/><ellipse cx="4.500" cy="18" rx="5" ry="4.500" fill="#EFE3D5" stroke="${INK}" stroke-width="1.300"/><circle cx="11" cy="13" r="1.500" fill="${INK}"/><path d="M4 8Q12 3 22 9" stroke="#EFC564" stroke-width="3.500" stroke-linecap="round" fill="none"/><path d="M16 24Q22 30 28 24" stroke="#3F8F86" stroke-width="4.500" fill="none" stroke-linecap="round"/></g>
 <g class="lg b" style="transform-origin:28px 40px"><rect x="27" y="39" width="4.500" height="17" rx="2" fill="#A2958F" stroke="${INK}" stroke-width="1.100"/></g><g class="lg a" style="transform-origin:43px 40px"><rect x="40" y="39" width="4.500" height="17" rx="2" fill="#A2958F" stroke="${INK}" stroke-width="1.100"/></g><g transform="translate(66 20)"><path d="M0 14V-6" stroke="#6F4524" stroke-width="2"/><rect x="-4" y="-6" width="8" height="9" rx="2" fill="#FFD66B" stroke="${INK}" stroke-width="1.400"/></g></svg>`
    /* small Barnaby for the pasture, same side view as the cart */
    const mini = () => {
      const s = cart(),
        i = s.indexOf('<g class="lg a"'),
        j = s.indexOf('<g transform="translate(66 20)">')
      return `<svg class="dkq" viewBox="-2 -4 60 62" aria-hidden="true"><ellipse cx="34" cy="55" rx="21" ry="3" fill="#0003"/><path class="dkt" d="M52 29Q60 32 58 42" fill="none" stroke="#54423F" stroke-width="3" stroke-linecap="round"/>${s.slice(i, j)}</svg>`
    }
    /* things to clear before farming, 28 x 26, ground at y 23 */
    const debris = {
      weed: () =>
        `<ellipse cx="14" cy="23" rx="9" ry="2.200" fill="#0002"/><g class="pa-sw" style="--d:.4s;--a:4deg"><path d="M13 23C10 17 7 15 4 14C8 13 11 15 13 18C12 12 12 8 14 4C16 8 16 13 15 18C17 14 20 12 24 13C20 15 17 18 15 23Z" fill="#7FA23C" stroke="#4F6B26" stroke-width="1.200" stroke-linejoin="round"/></g>`,
      stone: () =>
        `<ellipse cx="14" cy="22.500" rx="11" ry="2.800" fill="#0002"/><path d="M4 21C3 14 7 8 14 8S25 13 24 21Q14 25 4 21Z" fill="#AEB5B6" stroke="#6B7475" stroke-width="1.300"/><path d="M8 14Q10 10.500 14 10.500" stroke="#DDE2E2" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M17 13l-2 3 3 2" stroke="#838C8D" stroke-width="1.200" fill="none" stroke-linecap="round"/>`,
      stump: () =>
        `<ellipse cx="14" cy="22.500" rx="12" ry="2.800" fill="#0002"/><path d="M6 11V19L2 23H8L10 21L14 24L18 21L21 23H26L22 19V11Z" fill="#9A6B40" stroke="#5E3E22" stroke-width="1.300" stroke-linejoin="round"/><ellipse cx="14" cy="10.500" rx="8" ry="4" fill="#E3BE8A" stroke="#5E3E22" stroke-width="1.300"/><ellipse cx="14" cy="10.500" rx="4" ry="1.900" fill="none" stroke="#B98A54" stroke-width="1"/>`,
    }
    const debrisSvg = (k) =>
      `<svg width="28" height="26" viewBox="0 0 28 26" aria-hidden="true">${debris[k]()}</svg>`
    const CSS = `
.dkq{display:block;overflow:visible;width:100%;height:100%}.dkt{transform-box:fill-box;transform-origin:0 0;animation:bntail 2.200s ease-in-out infinite}
.pa,.bn,.coin{display:block;overflow:visible}
.pa-sw{transform-box:fill-box;transform-origin:50% 100%;animation:pasw 3.4s ease-in-out infinite;animation-delay:calc(var(--d)*-1 + var(--px,0s))}
@keyframes pasw{0%,100%{rotate:calc(var(--a)*-1)}50%{rotate:var(--a)}}
.pa-grow{transform-box:fill-box;transform-origin:50% 100%;animation:pagrow .75s cubic-bezier(.34,1.6,.5,1) var(--d,0s) backwards}
@keyframes pagrow{from{scale:.5 0}}
.pa-drop{animation:padrop .35s cubic-bezier(.5,0,.8,.6) var(--d,0s) backwards}@keyframes padrop{from{translate:0 -26px;opacity:0}}
.pa-hang{transform-box:fill-box;transform-origin:50% 0;animation:pahang 2.8s ease-in-out var(--d,0s) infinite}@keyframes pahang{0%,100%{rotate:-4deg}50%{rotate:5deg}}
.pa-open{animation:paopen 4s ease-in-out infinite}@keyframes paopen{0%,100%{scale:.88}50%{scale:1.1}}
.pa-peek{transform-box:fill-box;transform-origin:50% 100%;animation:papeek 3.2s ease-in-out infinite}@keyframes papeek{0%,70%,100%{translate:0 0}78%{translate:0 -4px;scale:.97 1.04}86%{translate:0 0;scale:1.04 .96}}
.pa-wob{transform-box:fill-box;transform-origin:50% 100%;animation:pawob 3s ease-in-out infinite}@keyframes pawob{0%,60%,100%{rotate:0deg;scale:1}70%{rotate:-4deg;scale:1.03 .98}80%{rotate:4deg}90%{rotate:-1deg}}
.pa-gl{animation:pagl 2.4s ease-in-out var(--d) infinite}@keyframes pagl{0%,60%,100%{opacity:.35}75%{opacity:1}}
.pa-rip{animation:parip 2.6s ease-in-out infinite}@keyframes parip{50%{translate:3px .8px}}
.coin .cg{animation:cglint 3.6s ease-in-out infinite}@keyframes cglint{0%,62%{translate:0 0}88%,100%{translate:62px 0}}
.coin .cf{transform-box:view-box;transform-origin:50% 50%}
.coin.spin .cf{animation:cspin 1.5s linear infinite}@keyframes cspin{0%{scale:1 1}25%{scale:.12 1}50%{scale:-1 1}75%{scale:-.12 1}100%{scale:1 1}}
.bn{width:100%;height:100%}
.bn-smile,.bn-m1{opacity:0}
.bn-eye{transform-box:fill-box;transform-origin:50% 60%;animation:bnblink 4.6s infinite}@keyframes bnblink{0%,94%,100%{scale:1}97%{scale:1.1 .08}}
.bn-ear{animation:bnear 6s ease-in-out infinite}.bn-ear.r{animation-delay:-2.3s}@keyframes bnear{0%,80%,100%{rotate:0deg}84%{rotate:9deg}88%{rotate:-6deg}92%{rotate:5deg}}
.bn-head{transform-box:view-box;transform-origin:50% 70%;animation:bnhead 4s ease-in-out infinite}@keyframes bnhead{0%,100%{translate:0 0;rotate:-.8deg}50%{translate:0 2.5px;rotate:.8deg}}
.bn-body{transform-box:view-box;transform-origin:50% 94%;animation:bnbody 4s ease-in-out infinite}@keyframes bnbody{50%{scale:1.02 .985}}
.bn-tail{transform-box:view-box;transform-origin:70% 79%;animation:bntail 2.6s ease-in-out infinite}@keyframes bntail{0%,100%{rotate:-7deg}50%{rotate:9deg}}
.bn-straw{transform-box:fill-box;transform-origin:0 100%;animation:bnstraw 2.2s ease-in-out infinite}@keyframes bnstraw{0%,100%{rotate:-4deg}50%{rotate:5deg}}
.bn.happy .bn-eye{display:none}.bn.happy .bn-smile{opacity:1}.bn.happy .bn-head{animation:bnjoy .5s ease-in-out 3}@keyframes bnjoy{40%{translate:0 -9px;rotate:3deg}}
.bn.talk .bn-m1{animation:bntalk .26s steps(2,jump-none) infinite}.bn.talk .bn-m0{animation:bntalk0 .26s steps(2,jump-none) infinite}@keyframes bntalk{from{opacity:0}to{opacity:1}}@keyframes bntalk0{from{opacity:1}to{opacity:0}}
.vn{transform-box:fill-box;transform-origin:50% 100%;animation:vn 7s ease-in-out infinite}@keyframes vn{0%,100%{scale:1 1}45%{scale:.55 1}60%{scale:1.05 1}}
.lid{transform-box:fill-box;transform-origin:50% 0;transition:translate .25s cubic-bezier(.34,1.5,.5,1),rotate .25s cubic-bezier(.34,1.5,.5,1)}.w.open .lid{translate:3px -9px;rotate:-13deg}
.go .whl{transform-box:fill-box;transform-origin:50% 50%;animation:whl 1s linear infinite}@keyframes whl{to{rotate:-360deg}}
.go .lg.a{animation:lgA .5s ease-in-out infinite}.go .lg.b{animation:lgB .5s ease-in-out infinite}.go .bd{animation:sbob .25s ease-in-out infinite}
`
    artCss.push(CSS)
    return {
      _: { sw, at, G, leaf, stem, vleaf, ear, frond, flower5, melon, flobe, P },
      mini,
      debrisSvg,
      C,
      ORDER,
      plant,
      plantSvg,
      produce,
      packet,
      coin,
      barnaby,
      barn,
      box,
      well,
      cart,
      seedCol,
    }
  })(),
)
