import { PA } from './pa.js'
/* Seasons and the full crop list. Extends PA (pastart.js). 42 crops: price, nights, sell, regrow, picks, chapter, seasons, and drawings.
   s = seasons it is sold and grows in (0 spring, 1 summer, 2 autumn, 3 winter). tree = stays all year, bears only in its seasons */
;(() => {
  const A = PA,
    { sw, at, G, leaf, stem, vleaf, ear, frond, flower5, flobe, P } = A._,
    C = A.C
  A.LEN = 14
  A.SEASONS = [
    { k: 'spring', name: 'Spring', c: '#E98BA6', bg: '#FBE3EA' },
    { k: 'summer', name: 'Summer', c: '#E9A62B', bg: '#FFF0C4' },
    { k: 'autumn', name: 'Autumn', c: '#C9692F', bg: '#FBE0C8' },
    { k: 'winter', name: 'Winter', c: '#5E93BF', bg: '#DFEDF7' },
  ]
  const SI = [
    '<g fill="#F6B3C4" stroke="#B45A76" stroke-width="1.400">' +
      [0, 72, 144, 216, 288]
        .map((a) => `<ellipse cx="12" cy="6.500" rx="3.400" ry="4.300" transform="rotate(${a} 12 12)"/>`)
        .join('') +
      '</g><circle cx="12" cy="12" r="2.600" fill="#F6C443"/>',
    '<g stroke="#E09A1E" stroke-width="2.400" stroke-linecap="round">' +
      [0, 45, 90, 135, 180, 225, 270, 315]
        .map((a) => `<path d="M12 1.800V4.400" transform="rotate(${a} 12 12)"/>`)
        .join('') +
      '</g><circle cx="12" cy="12" r="5.600" fill="#F9C73C" stroke="#C98412" stroke-width="1.300"/>',
    '<path d="M12 2.500C14 5 13.500 6.500 16.500 6 16 8.500 18.500 8.500 21 9.500 18.500 11 19.500 13 17 14.500 14.500 15.500 13.500 15 12.500 17.500V22H11.500V17.500C10.500 15 9.500 15.500 7 14.500 4.500 13 5.500 11 3 9.500 5.500 8.500 8 8.500 7.500 6 10.500 6.500 10 5 12 2.500Z" fill="#DB7A35" stroke="#8E4218" stroke-width="1.400" stroke-linejoin="round"/>',
    '<g stroke="#5E93BF" stroke-width="2" stroke-linecap="round" fill="none">' +
      [0, 60, 120]
        .map(
          (a) =>
            `<path d="M12 2V22M12 5.500L9.500 3.500M12 5.500l2.500-2M12 18.500l-2.500 2M12 18.500l2.500 2" transform="rotate(${a} 12 12)"/>`,
        )
        .join('') +
      '</g>',
  ]
  A.sIc = (i, w = 16) =>
    `<svg width="${w}" height="${w}" viewBox="0 0 24 24" aria-hidden="true">${SI[i]}</svg>`
  /* ---- shapes, centered on x,y ---- */
  const hi = (x, y, rx, ry, r = -30) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".5" transform="rotate(${r} ${x} ${y})"/>`
  const S = {
    radish: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0 9Q1 15-2 19" stroke="#F3E3E3" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M0-8C9-8 11 0 7 6 4 10-4 10-7 6-11 0-9-8 0-8Z" fill="#E0476A" stroke="#8C1F3D" stroke-width="1.500"/><path d="M-6 6Q0 10.500 6 6 3 10 0 10T-6 6Z" fill="#FBEDEE"/>${hi(-4, -3, 1.8, 3)}`,
        0,
        k,
      ),
    turnip: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0 9Q1 14-1 18" stroke="#D8CFC0" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M0-8C10-9 13 0 8 6 4 11-4 11-8 6-13 0-10-9 0-8Z" fill="#FBF5EA" stroke="#7C4B7E" stroke-width="1.500"/><path d="M0-8C10-9 12-2 10.500 1Q5-3 0 0T-10.500 1C-12-2-10-9 0-8Z" fill="#A863B0"/>${hi(-5, -4, 1.7, 2.6)}`,
        0,
        k,
      ),
    beet: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0 9Q1 14-2 19" stroke="#8E2A52" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M0-8C10-9 12 0 7 6 4 11-4 11-7 6-12 0-10-9 0-8Z" fill="#A02D5C" stroke="#561230" stroke-width="1.500"/><path d="M-5 2Q0 5 5 2M-6-2Q0 1 6-2" stroke="#C9608A" stroke-width="1.200" fill="none"/>${hi(-4, -4, 1.7, 2.6)}`,
        0,
        k,
      ),
    onion: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M-4 10l-1 4M0 10.500v4.500M4 10l1 4" stroke="#C9A878" stroke-width="1.200" stroke-linecap="round"/><path d="M0-12C1-7 10-6 10 2A10 9 0 0 1-10 2C-10-6-1-7 0-12Z" fill="#E3A24B" stroke="#8E5A1E" stroke-width="1.500" stroke-linejoin="round"/><path d="M0-9Q-6 0-3 10M0-9Q6 0 3 10" stroke="#B9782E" stroke-width="1.200" fill="none"/>${hi(-6, -1, 1.5, 3, 15)}`,
        0,
        k,
      ),
    garlic: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M-1-9V-16h3v7" fill="#EFE6D6" stroke="#9A8A74" stroke-width="1.300"/><path d="M0-10C1-6 10-5 10 3A10 8 0 0 1-10 3C-10-5-1-6 0-10Z" fill="#FBF6EE" stroke="#9A8A74" stroke-width="1.500" stroke-linejoin="round"/><path d="M0-8Q-7 0-4 10M0-8Q7 0 4 10" stroke="#C9B6CC" stroke-width="1.400" fill="none"/>`,
        0,
        k,
      ),
    potato: (x, y, k = 1, r = 0) =>
      at(
        x,
        y,
        `<path d="M-10-1C-11-8-3-9 2-8S12-3 11 3 3 9-3 8-9 5-10-1Z" fill="#C99A63" stroke="#7B5530" stroke-width="1.500"/><g fill="#8E6538"><circle cx="-4" cy="-3" r="1"/><circle cx="4" cy="-1" r="1"/><circle cx="-1" cy="4" r="1"/><circle cx="7" cy="3" r=".9"/></g>${hi(-3, -5, 3, 1.3, -8)}`,
        r,
        k,
      ),
    parsnip: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M-7-6Q0-11 7-6Q6 6 0 18Q-6 6-7-6Z" fill="#F4E3B6" stroke="#9A7B3E" stroke-width="1.500" stroke-linejoin="round"/><path d="M-5-2h5M0 3h4M-3 8h3" stroke="#C9AC6A" stroke-width="1.200" stroke-linecap="round"/>`,
        0,
        k,
      ),
    leek: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M-3 0L-9-20M0 0V-23M3 0L9-20" stroke="#3F7A34" stroke-width="6" stroke-linecap="round"/><path d="M-3 0L-9-20M0 0V-23M3 0L9-20" stroke="#6FAE55" stroke-width="3.600" stroke-linecap="round"/><path d="M-4-6H4V14Q0 18-4 14Z" fill="#F7F6E4" stroke="#7E8A5A" stroke-width="1.400"/><path d="M-1-3V13M2-3V12" stroke="#D3DDB2" stroke-width="1.100"/><path d="M-2 16v3M1 16.500v3" stroke="#B9A77C" stroke-width="1"/>`,
        0,
        k,
      ),
    cabbage: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M-15 6C-19-2-14-12-8-11-4-17 5-17 8-11 15-12 19-2 15 6 10 12-10 12-15 6Z" fill="#6FB455" stroke="#2F6B33" stroke-width="1.600"/><circle cy="0" r="10.500" fill="#A9DB86" stroke="#4E8F42" stroke-width="1.400"/><path d="M0 10V-7M0 4Q-6 2-8-3M0 4Q6 2 8-3M0-2Q-3-3-4-6M0-2Q3-3 4-6" stroke="#6FAE55" stroke-width="1.300" fill="none" stroke-linecap="round"/>${hi(-5, -6, 3, 1.6)}`,
        0,
        k,
      ),
    lettuce: (x, y, k = 1) =>
      at(
        x,
        y,
        `${[
          [-9, 2, '#6DBB4A'],
          [9, 2, '#6DBB4A'],
          [-5, -6, '#8CCF62'],
          [5, -6, '#8CCF62'],
          [0, 3, '#A9E07E'],
        ]
          .map(
            ([a, b, c]) =>
              `<path d="M${a} ${b + 9}C${a - 9} ${b + 8} ${a - 9} ${b - 1} ${a - 6} ${b - 3} ${a - 7} ${b - 8} ${a - 1} ${b - 9} ${a} ${b - 7} ${a + 1} ${b - 9} ${a + 7} ${b - 8} ${a + 6} ${b - 3} ${a + 9} ${b - 1} ${a + 9} ${b + 8} ${a} ${b + 9}Z" fill="${c}" stroke="#3F7A34" stroke-width="1.300"/>`,
          )
          .join(
            '',
          )}<path d="M0 11V-1M-5 2V-9M5 2V-9" stroke="#E3F6CB" stroke-width="1.400" stroke-linecap="round"/>`,
        0,
        k,
      ),
    spinach: (x, y, k = 1) =>
      at(
        x,
        y,
        [-60, -30, 0, 30, 60]
          .map((r, i) => leaf(0, 8, i % 2 ? 18 : 20, r, i % 2 ? '#4F9A3F' : '#3F8A38', '#22562A', 0.44))
          .join(''),
        0,
        k,
      ),
    kale: (x, y, k = 1) =>
      at(
        x,
        y,
        [-52, -26, 0, 26, 52]
          .map((r, i) =>
            at(
              0,
              10,
              `<path d="M0 0V-10" stroke="#C8E0B0" stroke-width="2.200"/><path d="M0-6C-5-5-7-9-5-11-9-13-7-17-5-17-7-21-2-24 0-22 2-24 7-21 5-17 7-17 9-13 5-11 7-9 5-5 0-6Z" fill="${i % 2 ? '#3E7F63' : '#4E9576'}" stroke="#1F4F3D" stroke-width="1.300"/><path d="M0-6V-18" stroke="#BFE0CC" stroke-width="1.100"/>`,
              r,
            ),
          )
          .join(''),
        0,
        k,
      ),
    bean: (x, y, k = 1, r = 0, c = '#7CC05A', o = '#2F6B33') =>
      at(
        x,
        y,
        `<path d="M0-9C-4-6-5 6-1 12 1 14 3 13 3 11 4 4 4-4 1-9Z" fill="${c}" stroke="${o}" stroke-width="1.300" stroke-linejoin="round"/><g fill="#fff" opacity=".4"><circle cx="0" cy="-3" r="1.500"/><circle cx="-.5" cy="2" r="1.700"/><circle cx="0" cy="7" r="1.500"/></g>`,
        r,
        k,
      ),
    lentil: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M-5-3Q0-7 5-3T5 5Q0 8-5 5T-5-3Z" fill="#C7A25A" stroke="#7A5A22" stroke-width="1.200"/><circle cx="-1.500" cy="1" r="1.900" fill="#9A6B2E"/><circle cx="2.500" cy="1" r="1.700" fill="#9A6B2E"/>`,
        0,
        k,
      ),
    tomato: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0-6C7-9 11-2 9 4S-7 11-9 4-7-9 0-6Z" fill="#E4472F" stroke="#8C1D12" stroke-width="1.500"/><path d="M0-6l-5-2M0-6l5-2M0-6l-3 3M0-6l3 3M0-6V-10" stroke="#3F7A34" stroke-width="1.900" stroke-linecap="round"/>${hi(-4, 0, 1.6, 2.8, 20)}`,
        0,
        k,
      ),
    pepper: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0-7C5-10 9-6 8 0S5 12 2 12Q0 9-2 12C-5 12-8 6-8 0S-5-10 0-7Z" fill="#F2B632" stroke="#9A6A0E" stroke-width="1.500" stroke-linejoin="round"/><path d="M0-6Q-2 2 0 9" stroke="#C98F12" stroke-width="1.200" fill="none"/><path d="M0-7V-12" stroke="#3F7A34" stroke-width="2.600" stroke-linecap="round"/>${hi(-4.5, -1, 1.3, 3.5, 5)}`,
        0,
        k,
      ),
    eggplant: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0-9C5-8 5-2 7 2 10 9 5 14 0 14S-10 9-7 2C-5-2-5-8 0-9Z" fill="#5C3A82" stroke="#2B1645" stroke-width="1.500"/><path d="M-5-6L0-11 5-6 2.500-4 0-6.500-2.500-4Z" fill="#5FA544" stroke="#2F6B33" stroke-width="1.200" stroke-linejoin="round"/><path d="M0-10V-14" stroke="#3F7A34" stroke-width="2.200" stroke-linecap="round"/>${hi(-4, 5, 1.4, 4, 12)}`,
        0,
        k,
      ),
    strawberry: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0-6C7-9 11-3 8 3 6 8 2 11 0 12-2 11-6 8-8 3-11-3-7-9 0-6Z" fill="#E33E4C" stroke="#8C1426" stroke-width="1.500"/><g fill="#FCE08A"><circle cx="-4" cy="-1" r=".9"/><circle cx="1" cy="1" r=".9"/><circle cx="5" cy="-1" r=".9"/><circle cx="-2" cy="5" r=".9"/><circle cx="3" cy="5" r=".9"/></g><path d="M0-6l-6-2 2-1-1-3 4 2 1-3 1 3 4-2-1 3 2 1z" fill="#5FA544" stroke="#2F6B33" stroke-width="1" stroke-linejoin="round"/>`,
        0,
        k,
      ),
    berries:
      (c, o, l) =>
      (x, y, k = 1) =>
        at(
          x,
          y,
          `${[
            [-5, 1],
            [1, -3],
            [6, 2],
            [0, 5],
          ]
            .map(
              ([a, b]) =>
                `<circle cx="${a}" cy="${b}" r="4.300" fill="${c}" stroke="${o}" stroke-width="1.200"/><circle cx="${a - 1.3}" cy="${b - 1.4}" r="1.200" fill="${l}"/>`,
            )
            .join('')}`,
          0,
          k,
        ),
    pumpkin: (x, y, k = 1) =>
      at(
        x,
        y,
        `<ellipse cx="-9" rx="8" ry="11.500" fill="#E0762A" stroke="#93430F" stroke-width="1.500"/><ellipse cx="9" rx="8" ry="11.500" fill="#E0762A" stroke="#93430F" stroke-width="1.500"/><ellipse rx="8.500" ry="13" fill="#F08F3A" stroke="#93430F" stroke-width="1.500"/><path d="M0-12Q-1-17 4-19" stroke="#5E7F33" stroke-width="3.600" fill="none" stroke-linecap="round"/>${hi(-3, -6, 1.7, 3.6, 12)}`,
        0,
        k,
      ),
    corn: (x, y, k = 1, r = 0) =>
      at(
        x,
        y,
        `<path d="M0-15C5-13 6 0 5 9H-5C-6 0-5-13 0-15Z" fill="#F9CF4A" stroke="#A97B14" stroke-width="1.300"/><path d="M-2-11V8M2-11V8M-5-6H5M-5-1H5M-5 4H5" stroke="#D9A62C" stroke-width="1" /><path d="M0 14C-9 11-9 0-6-5-3 0-2 6 0 14ZM0 14C9 11 9 0 6-5 3 0 2 6 0 14Z" fill="#7CC05A" stroke="#2F6B33" stroke-width="1.300" stroke-linejoin="round"/>`,
        r,
        k,
      ),
    sunflower: (x, y, k = 1) =>
      at(
        x,
        y,
        `<g class="pa-open">${Array.from({ length: 12 }, (_, i) => `<ellipse cy="-9" rx="3" ry="5.600" transform="rotate(${i * 30})" fill="${i % 2 ? '#F9C73C' : '#F2AE22'}" stroke="#A9700C" stroke-width="1"/>`).join('')}<circle r="6.600" fill="#7A4A22" stroke="#4A2A10" stroke-width="1.400"/><g fill="#A9713C"><circle cx="-2" cy="-2" r="1"/><circle cx="2" cy="-1" r="1"/><circle cx="0" cy="2.500" r="1"/><circle cx="-3" cy="2" r=".8"/></g></g>`,
        0,
        k,
      ),
    lily: (x, y, k = 1) =>
      at(
        x,
        y,
        `<g class="pa-open">${[0, 60, 120, 180, 240, 300].map((a, i) => `<path d="M0 0C-4-4-3-10 0-13 3-10 4-4 0 0Z" transform="rotate(${a})" fill="${i % 2 ? '#fff' : '#F7F0FB'}" stroke="#A98BB8" stroke-width="1.100" stroke-linejoin="round"/>`).join('')}<g stroke="#D99A1E" stroke-width="1.300" stroke-linecap="round"><path d="M0 0L-3-5M0 0L3-5M0 0V-6"/></g><circle r="1.800" fill="#A9D67E"/></g>`,
        0,
        k,
      ),
    crocus: (x, y, k = 1) =>
      at(
        x,
        y,
        `<g class="pa-open"><path d="M0 4C-9 2-9-8-6-11-3-8-2-6 0-13 2-6 3-8 6-11 9-8 9 2 0 4Z" fill="#9A7BE0" stroke="#4E3596" stroke-width="1.300" stroke-linejoin="round"/><path d="M0 3Q-4-3-6-9M0 3Q4-3 6-9" stroke="#C5B0F5" stroke-width="1.100" fill="none"/><path d="M0 0L-3-10M0 0L3-10M0 0V-12" stroke="#E8622A" stroke-width="1.700" stroke-linecap="round"/></g>`,
        0,
        k,
      ),
    snowdrop: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0 0C-1-2-1-4 0-5" stroke="#3F7A34" stroke-width="2.600"/><path d="M0 0C-6 2-7 9-4 12-2 9-1 6 0 0ZM0 0C6 2 7 9 4 12 2 9 1 6 0 0ZM0 0C-3 4-3 11 0 14 3 11 3 4 0 0Z" fill="#fff" stroke="#8FA8BF" stroke-width="1.100" stroke-linejoin="round"/><path d="M-1.500 11Q0 9 1.500 11" stroke="#6DBB4A" stroke-width="1.400" fill="none"/>`,
        0,
        k,
      ),
    umbel: (x, y, k = 1) =>
      at(
        x,
        y,
        `${[-50, -25, 0, 25, 50].map((r) => `<g transform="rotate(${r})"><path d="M0 0V-10" stroke="#5FA544" stroke-width="1.300"/><circle cy="-12" r="3" fill="#fff" stroke="#B9A0C4" stroke-width="1"/><circle cy="-12" r="1" fill="#F3B6CC"/></g>`).join('')}`,
        0,
        k,
      ),
    olive: (x, y, k = 1) =>
      at(
        x,
        y,
        `<ellipse rx="4.600" ry="6.200" fill="#7E8F3A" stroke="#3E4A16" stroke-width="1.300"/>${hi(-1.5, -2, 1, 2, 15)}`,
        0,
        k,
      ),
    citron: (x, y, k = 1) =>
      at(
        x,
        y,
        `<path d="M0-9C6-9 9-3 8 3 7 8 3 9 1 12Q0 13.500-1 12C-3 9-7 8-8 3-9-3-6-9 0-9Z" fill="#F7DC4B" stroke="#A98A12" stroke-width="1.400"/><path d="M-3-4Q-5 1-3 6M3-4Q5 1 3 6" stroke="#D9B92E" stroke-width="1.200" fill="none"/><path d="M0-9V-12" stroke="#5E7F33" stroke-width="2" stroke-linecap="round"/>`,
        0,
        k,
      ),
    apricot: (x, y, k = 1) =>
      at(
        x,
        y,
        `<circle r="8" fill="#F5A04A" stroke="#A9561A" stroke-width="1.400"/><path d="M1-8Q-4 0 0 8" stroke="#D9772E" stroke-width="1.400" fill="none"/><ellipse cx="4" cy="2" rx="3" ry="4.500" fill="#EE7A52" opacity=".5"/><path d="M0-8V-11" stroke="#6B4A2A" stroke-width="2" stroke-linecap="round"/>${hi(-4, -3, 1.4, 2.5, 20)}`,
        0,
        k,
      ),
  }
  S.blueberry = S.berries('#4F6FC4', '#243A80', '#B9CBF5')
  S.cranberry = S.berries('#C9283C', '#6E0F20', '#F5A9B2')
  /* ---- plant families ---- */
  const hang = (f, l) =>
    l
      .map(([x, y, k = 0.8, r = 0], i) => `<g class="pa-hang" style="--d:${i * 0.25}s">${f(x, y, k, r)}</g>`)
      .join('')
  const fr = (n, h, c1 = G.l, c2 = '#74B84F') =>
    (n === 5 ? [-42, -20, 0, 20, 42] : [-26, 0, 26])
      .map((r, i) =>
        sw(
          frond(32, n === 5 ? 52 : 62, n === 5 ? (i === 2 ? h + 4 : h) : h * 0.75, r, i % 2 ? c1 : c2),
          i * 0.1,
          3,
        ),
      )
      .join('')
  const broad = (n, y, h, c1, c2, o) =>
    (n === 5 ? [-48, -24, 0, 24, 48] : [-30, 0, 30])
      .map((r, i) => sw(leaf(32, y, i === 2 && n === 5 ? h + 4 : h, r, i % 2 ? c1 : c2, o, 0.34), i * 0.1, 3))
      .join('')
  const root = (f, top, k = 1, dy = 0) => ({
    mid: () => top(3),
    ripe: () =>
      `<g class="pa-peek"><svg x="0" y="0" width="64" height="63" viewBox="0 0 64 63"><g transform="translate(0 3)">${f(32, 57 + dy, k * 1.08)}</g></svg><g transform="translate(0 -2)">${top(5)}</g></g>`,
  })
  const head = (f, k) => ({
    mid: () => sw(f(32, 56, k * 0.62), 0, 1.5),
    ripe: () => sw(f(32, 50, k), 0, 1.2),
  })
  const bush = (c1, c2) =>
    sw(
      vleaf(16, 50, 1.05, -26, c1) +
        vleaf(48, 50, 1.05, 26, c2) +
        vleaf(24, 38, 1.1, -12, c2) +
        vleaf(41, 38, 1.1, 12, c1) +
        vleaf(32, 28, 1.1, 0, c1) +
        vleaf(32, 50, 1.1, 0, c2),
      0,
      1.6,
    )
  const bushy = (f, at9, c1 = G.m, c2 = G.l, pre = '', flo = '') => ({
    mid: () =>
      pre +
      sw(vleaf(22, 54, 0.9, -20, c1) + vleaf(42, 54, 0.9, 20, c2) + vleaf(32, 44, 1, 0, c1), 0, 1.6) +
      flo,
    ripe: () => pre + stem('M32 62V34', G.d, 3) + bush(c1, c2) + hang(f, at9),
  })
  const stake = stem('M32 62V8', '#A97745', 2.8)
  const flowers = (f, h, pos, lf = 1, c = G.m) => ({
    mid: () =>
      pos
        .slice(0, 3)
        .map(([d, y], i) =>
          sw(
            stem(`M${32 + d * 0.5} 62L${32 + d * 0.8} 42`, c, 2) +
              leaf(32 + d * 0.6, 56, 12, d < 0 ? -40 : 40, G.l) +
              `<ellipse cx="${32 + d * 0.8}" cy="39" rx="2.800" ry="4" fill="${h}" stroke="${G.d}" stroke-width="1"/>`,
            i * 0.13,
          ),
        )
        .join(''),
    ripe: () =>
      pos
        .map(([d, y, k = 1], i) =>
          sw(
            stem(`M${32 + d * 0.4} 62Q${32 + d * 0.6} 48 ${32 + d} ${y}`, c, 2.2) +
              (lf ? leaf(32 + d * 0.55, 58, 15, d < 0 ? -42 : 42, G.l) : '') +
              f(32 + d, y, k),
            i * 0.15,
            3.2,
          ),
        )
        .join(''),
  })
  const tree = (f, l1, l2, o, pos, tr = '#7A5230', rd = 0) => ({
    tree: 1,
    mid: () =>
      stem('M32 62V42', tr, 4) +
      sw(
        `<path d="M32 20C19 20 15 31 19 38S45 46 46 37 45 20 32 20Z" fill="${l1}" stroke="${o}" stroke-width="1.500"/>${leaf(26, 35, 9, -30, l2, o)}${leaf(38, 31, 9, 30, l2, o)}`,
        0,
        1.5,
      ),
    ripe: () =>
      stem('M32 62V38M32 48L21 37M32 46L43 35', tr, 4.4) +
      sw(
        (rd
          ? `<circle cx="18" cy="26" r="12" fill="${l1}" stroke="${o}" stroke-width="1.600"/><circle cx="46" cy="25" r="12" fill="${l1}" stroke="${o}" stroke-width="1.600"/><circle cx="32" cy="16" r="14" fill="${l1}" stroke="${o}" stroke-width="1.600"/><path d="M12 24h40v12q-20 8-40 0z" fill="${l1}"/>`
          : `<path d="M32 3C16 1 6 13 9 26S20 44 32 43 54 38 55 26 48 4 32 3Z" fill="${l1}" stroke="${o}" stroke-width="1.600"/>`) +
          `<path d="M15 19q4-9 13-11" stroke="${l2}" stroke-width="4" stroke-linecap="round" fill="none"/>${leaf(30, 20, 9, -30, l2, o)}${leaf(46, 22, 9, 30, l2, o)}${leaf(20, 32, 8, -20, l2, o)}`,
        0,
        1.5,
      ) +
      hang(f, pos),
  })
  const grain = (c, o, g1, awn) => ({
    mid: () =>
      [-13, -5, 4, 13]
        .map((d, i) =>
          sw(
            stem(`M${32 + d * 0.6} 62Q${32 + d * 0.8} 46 ${32 + d} 38`, '#6E9E3C', 2.2) +
              ear(32 + d, 39, d * 0.6, '#B7D078', '#5C8A34', 0.68),
            i * 0.12,
          ),
        )
        .join(''),
    ripe: () =>
      [-18, -9, 0, 9, 18]
        .map((d, i) =>
          sw(
            stem(`M${32 + d * 0.45} 62Q${32 + d * 0.7} 46 ${32 + d} 34`, g1, 2.3) +
              leaf(32 + d * 0.5, 56, 13, d < 0 ? -48 : 48, c, o, 0.24) +
              awn(32 + d, 34, d * 0.8),
            i * 0.14,
            3.4,
          ),
        )
        .join(''),
  })
  const barl = (x, y, r) =>
    at(
      x,
      y,
      `<g stroke="#9A8A3A" stroke-width=".9" stroke-linecap="round">${[-7, -4, 0, 4, 7].map((d) => `<path d="M${d * 0.3}-12L${d}-30"/>`).join('')}</g>${[0, 1, 2, 3].map((i) => `<ellipse cx="-2.600" cy="${-i * 4 - 1}" rx="2.200" ry="3.200" transform="rotate(-24 -2.600 ${-i * 4 - 1})" fill="#DCC98A" stroke="#8E7A34" stroke-width="1"/><ellipse cx="2.600" cy="${-i * 4 - 1}" rx="2.200" ry="3.200" transform="rotate(24 2.600 ${-i * 4 - 1})" fill="#DCC98A" stroke="#8E7A34" stroke-width="1"/>`).join('')}`,
      r,
      0.95,
    )
  const mill = (x, y, r) =>
    at(
      x,
      y,
      `<path d="M0 2C-5-2-5-20 0-24 5-20 5-2 0 2Z" fill="#D98B3A" stroke="#87480F" stroke-width="1.300"/><g fill="#F5BE73"><circle cx="-1.500" cy="-4" r="1.200"/><circle cx="1.500" cy="-8" r="1.200"/><circle cx="-1.300" cy="-12" r="1.200"/><circle cx="1.300" cy="-16" r="1.200"/></g>`,
      r,
      0.95,
    )
  const stalk = (f) => ({
    mid: () =>
      [-12, 0, 12]
        .map((d, i) =>
          sw(
            stem(`M${32 + d} 62V${40 - (i === 1 ? 6 : 0)}`, G.m, 3) +
              leaf(32 + d, 54, 14, -50, G.l) +
              leaf(32 + d, 48, 14, 50, G.l),
            i * 0.12,
          ),
        )
        .join(''),
    ripe: () =>
      [-14, 13, 0]
        .map((d, i) =>
          sw(
            stem(`M${32 + d} 62V${i === 2 ? 14 : 20}`, G.m, 3.6) +
              leaf(32 + d, 56, 20, -55, G.l) +
              leaf(32 + d, 46, 20, 52, G.m) +
              leaf(32 + d, 34, 18, -46, G.l) +
              stem(
                `M${32 + d} ${i === 2 ? 14 : 20}l-4-8M${32 + d} ${i === 2 ? 14 : 20}V${i === 2 ? 4 : 10}M${32 + d} ${i === 2 ? 14 : 20}l4-8`,
                '#D9B650',
                1.7,
              ),
            i * 0.14,
            2.4,
          ),
        )
        .join('') +
      hang(f, [
        [23, 40, 0.68, -14],
        [41, 36, 0.72, 16],
      ]),
  })
  /* id: [name, price, nights, sell, regrow, picks, chapter, seasons, card, seed color, tip, art, produce] ; picks 0 = forever */
  const top = (n) => fr(n, 28),
    bt = (n) => broad(n, n === 5 ? 52 : 62, n === 5 ? 26 : 20, '#8CC75E', '#5FA544'),
    rd = (n) => broad(n, n === 5 ? 52 : 62, n === 5 ? 26 : 20, '#7FB455', '#4F8F45', '#7E2348'),
    gr = (n) =>
      (n === 5 ? [-22, -10, 0, 10, 22] : [-14, 0, 14])
        .map((r, i) =>
          sw(
            at(
              32,
              n === 5 ? 50 : 62,
              `<path d="M-1.800 0Q-2-16 0-${n === 5 ? 34 : 22}Q2-16 1.800 0Z" fill="${i % 2 ? '#86C75B' : '#5FA544'}" stroke="${G.d}" stroke-width="1.200" stroke-linejoin="round"/>`,
              r,
            ),
            i * 0.1,
            3,
          ),
        )
        .join('')
  const one =
    (f, k, y = 20) =>
    () =>
      f(20, y, k)
  const N = {
    barley: [
      'Barley',
      16,
      2,
      28,
      0,
      0,
      1,
      [0, 3],
      '#F3E8C4',
      '#C9A85A',
      'First in, first ripe. Good for cold ground.',
      grain('#CDB86A', '#8E7A34', '#B7A04A', barl),
      () =>
        [-9, -3, 3, 9]
          .map(
            (d) =>
              stem(`M${20 + d * 0.1} 37L${20 + d} 22`, '#B7A04A', 2) +
              at(20 + d, 23, barl(0, 0, 0), d * 2, 0.62),
          )
          .join('') +
        '<rect x="14.500" y="27" width="11" height="4.500" rx="2" fill="#6F9DEB" stroke="#33559E" stroke-width="1.200"/>',
    ],
    radish: [
      'Radish',
      14,
      2,
      24,
      0,
      0,
      1,
      [0],
      '#FBDDE3',
      '#B9543E',
      'Bites back a little.',
      root(S.radish, bt, 1),
      () => broadP('#8CC75E', '#5FA544') + S.radish(20, 23, 1.05),
    ],
    lettuce: [
      'Lettuce',
      26,
      3,
      46,
      0,
      0,
      1,
      [0],
      '#E2F5CF',
      '#E9DCC0',
      'Crisp by the third morning.',
      head(S.lettuce, 1.25),
      one(S.lettuce, 1.15),
    ],
    onion: [
      'Onion',
      36,
      4,
      66,
      0,
      0,
      2,
      [0],
      '#FBE9C6',
      '#3E3A36',
      'Makes Hattie cry. Happy tears.',
      root(S.onion, gr, 1),
      () => gl(3) + S.onion(20, 24, 1.1),
    ],
    garlic: [
      'Garlic',
      40,
      4,
      74,
      0,
      0,
      2,
      [0],
      '#F0EAF3',
      '#F0E6D2',
      'Keeps well, sells well.',
      root(S.garlic, gr, 1),
      one(S.garlic, 1.35, 23),
    ],
    beans: [
      'Fava beans',
      55,
      4,
      34,
      2,
      4,
      2,
      [0],
      '#E0F2D2',
      '#A9713C',
      'Climbs its pole and keeps on giving.',
      bushy(
        S.bean,
        [
          [18, 44, 1, 8],
          [46, 42, 1, -8],
          [29, 32, 1, 4],
          [39, 54, 0.9, -6],
        ],
        G.m,
        G.l,
        stake,
      ),
      () => S.bean(13, 20, 1.15, 14) + S.bean(22, 20, 1.15) + S.bean(31, 20, 1.15, -14),
    ],
    cabbage: [
      'Cabbage',
      70,
      6,
      130,
      0,
      0,
      2,
      [0],
      '#DDF0D0',
      '#5A3A26',
      'A week of patience, wrapped up tight.',
      head(S.cabbage, 1.3),
      one(S.cabbage, 1.08, 21),
    ],
    lily: [
      'Lily',
      60,
      5,
      118,
      0,
      0,
      3,
      [0],
      '#F1E8F6',
      '#C9A98A',
      '“Consider the lilies, how they grow.” Luke 12:27',
      flowers(S.lily, '#F2EAF7', [
        [-15, 26],
        [0, 17, 1.15],
        [15, 27],
      ]),
      () =>
        stem('M20 37V20', G.m, 2.2) +
        leaf(20, 36, 12, -42, G.l) +
        leaf(20, 34, 12, 42, G.l) +
        S.lily(20, 16, 1.08),
    ],
    strawberry: [
      'Strawberries',
      90,
      5,
      45,
      2,
      5,
      3,
      [0],
      '#FBDADC',
      '#E2B24A',
      'Five pickings, if you can stop eating them.',
      bushy(S.strawberry, [
        [17, 52, 0.85],
        [32, 50, 0.95],
        [47, 53, 0.85],
        [25, 38, 0.75],
      ]),
      one(S.strawberry, 1.6),
    ],
    apricot: [
      'Apricot tree',
      260,
      8,
      60,
      3,
      0,
      3,
      [0, 1],
      '#FDE5CC',
      '#A9713C',
      'A tree. It stays, and it remembers you.',
      tree(S.apricot, '#6DB24C', '#9AD676', '#3F7A34', [
        [19, 30, 0.75],
        [34, 35, 0.85],
        [46, 28, 0.75],
      ]),
      () => leaf(20, 12, 10, 40, G.l) + S.apricot(20, 23, 1.55),
    ],
    lentils: [
      'Lentils',
      18,
      2,
      31,
      0,
      0,
      1,
      [1],
      '#F4E7C6',
      '#9A6B2E',
      'Esau traded a birthright for a bowl.',
      bushy(
        S.lentil,
        [
          [18, 48, 0.9],
          [46, 48, 0.9],
          [26, 36, 0.85],
          [39, 37, 0.85],
          [32, 52, 0.9],
        ],
        '#7FB05A',
        '#9CCB74',
      ),
      () =>
        `<path d="M6 20H34Q33 34 20 34T6 20Z" fill="#C8784A" stroke="#7A3E1E" stroke-width="1.600"/><ellipse cx="20" cy="20" rx="14" ry="5" fill="#E0A878" stroke="#7A3E1E" stroke-width="1.400"/>${[
          [13, 19],
          [17, 21],
          [21, 18.5],
          [25, 21],
          [28, 19],
          [19, 17.5],
        ]
          .map(
            ([x, y]) =>
              `<ellipse cx="${x}" cy="${y}" rx="2.400" ry="1.700" fill="#9A6B2E" stroke="#5E3E14" stroke-width=".8"/>`,
          )
          .join('')}`,
    ],
    mint: [
      'Mint',
      24,
      2,
      13,
      1,
      4,
      1,
      [1],
      '#D8F3E4',
      '#3E3A36',
      'Snip it today, it is back tomorrow.',
      {
        mid: () =>
          [-10, 0, 10]
            .map((d, i) =>
              sw(
                stem(`M${32 + d} 62V44`, '#4E9576', 2) +
                  leaf(32 + d, 54, 9, -60, '#8FE0B8', '#2F7F5E') +
                  leaf(32 + d, 54, 9, 60, '#8FE0B8', '#2F7F5E'),
                i * 0.12,
              ),
            )
            .join(''),
        ripe: () =>
          [-17, -6, 6, 17]
            .map((d, i) =>
              sw(
                stem(`M${32 + d * 0.6} 62L${32 + d} 26`, '#4E9576', 2) +
                  [54, 44, 34]
                    .map(
                      (y, j) =>
                        leaf(32 + d * (0.68 + j * 0.12), y, 12 - j * 2, -62, '#7FD6A9', '#2F7F5E', 0.5) +
                        leaf(32 + d * (0.68 + j * 0.12), y, 12 - j * 2, 62, '#9BE6C2', '#2F7F5E', 0.5),
                    )
                    .join('') +
                  leaf(32 + d, 28, 8, 0, '#B5F0D2', '#2F7F5E', 0.5),
                i * 0.13,
                3,
              ),
            )
            .join(''),
      },
      () =>
        stem('M20 37V12', '#4E9576', 2.2) +
        [30, 22, 14]
          .map(
            (y, j) =>
              leaf(20, y, 14 - j * 2, -62, '#7FD6A9', '#2F7F5E', 0.5) +
              leaf(20, y, 14 - j * 2, 62, '#9BE6C2', '#2F7F5E', 0.5),
          )
          .join('') +
        leaf(20, 13, 9, 0, '#B5F0D2', '#2F7F5E', 0.5),
    ],
    tomato: [
      'Tomatoes',
      45,
      4,
      30,
      2,
      4,
      2,
      [1],
      '#FBDDD3',
      '#E9C98A',
      'Tie them up and stand back.',
      bushy(
        S.tomato,
        [
          [18, 46, 0.85],
          [46, 45, 0.85],
          [27, 33, 0.8],
          [38, 53, 0.9],
        ],
        G.m,
        G.l,
        stake,
      ),
      one(S.tomato, 1.65, 21),
    ],
    pepper: [
      'Peppers',
      60,
      4,
      38,
      2,
      4,
      2,
      [1],
      '#FFF0C4',
      '#F2E6C0',
      'Sweet ones. Mostly.',
      bushy(S.pepper, [
        [18, 46, 0.85],
        [46, 46, 0.85],
        [32, 36, 0.85],
        [31, 54, 0.8],
      ]),
      one(S.pepper, 1.4),
    ],
    corn: [
      'Corn',
      60,
      5,
      46,
      3,
      4,
      2,
      [1, 2],
      '#FFF2BF',
      '#F2C94C',
      'Tall enough to lose a sheep in.',
      stalk(S.corn),
      one(S.corn, 1.25),
    ],
    sunflower: [
      'Sunflowers',
      55,
      5,
      112,
      0,
      0,
      2,
      [1],
      '#FFEBB0',
      '#4A3A30',
      'They follow the light. Good habit.',
      flowers(S.sunflower, '#8CC75E', [
        [-15, 30, 0.8],
        [14, 27, 0.85],
        [0, 15, 1.05],
      ]),
      () => S.sunflower(20, 20, 1.15),
    ],
    blueberry: [
      'Blueberries',
      130,
      6,
      58,
      2,
      5,
      3,
      [1],
      '#DEE5FA',
      '#6B4A2A',
      'Five pickings, blue fingers.',
      bushy(S.blueberry, [
        [17, 46, 0.85],
        [46, 45, 0.85],
        [31, 35, 0.9],
        [32, 54, 0.85],
      ]),
      one(S.blueberry, 1.65),
    ],
    millet: [
      'Millet',
      15,
      2,
      26,
      0,
      0,
      1,
      [2],
      '#F9E3C6',
      '#E3B878',
      'Little seed, big armful.',
      grain('#C9A05A', '#87480F', '#A9853A', mill),
      () =>
        [-9, 0, 9]
          .map(
            (d) =>
              stem(`M${20 + d * 0.1} 37L${20 + d} 22`, '#A9853A', 2) +
              at(20 + d, 24, mill(0, 0, 0), d * 1.8, 0.74),
          )
          .join('') +
        '<rect x="14.500" y="28" width="11" height="4.500" rx="2" fill="#5FA544" stroke="#2F6B33" stroke-width="1.200"/>',
    ],
    beet: [
      'Beets',
      22,
      2,
      37,
      0,
      0,
      1,
      [2],
      '#F5D6E2',
      '#7E2348',
      'Stains everything it loves.',
      root(S.beet, rd, 1),
      () => broadP('#7FB455', '#4F8F45', '#7E2348') + S.beet(20, 23, 1.05),
    ],
    potato: [
      'Potatoes',
      32,
      3,
      56,
      0,
      0,
      1,
      [2],
      '#F0E0C6',
      '#C99A63',
      'Dig in. They hide well.',
      {
        mid: () => bushy(S.potato, []).mid(),
        ripe: () =>
          bush('#5E9A4C', '#82BC62') +
          flower5(24, 30, 0.7, '#fff', '#A98BC4', '#F6C443') +
          flower5(42, 34, 0.7, '#fff', '#A98BC4', '#F6C443') +
          S.potato(20, 60, 0.72, -10) +
          S.potato(45, 60, 0.72, 12) +
          S.potato(32, 62, 0.85),
      },
      () => S.potato(15, 25, 1, -14) + S.potato(26, 18, 1, 12) + S.potato(24, 29, 0.95),
    ],
    eggplant: [
      'Eggplant',
      55,
      4,
      36,
      2,
      4,
      2,
      [2],
      '#E6DBF1',
      '#E3C98A',
      'Purple as a king’s sleeve.',
      bushy(S.eggplant, [
        [18, 46, 0.8],
        [46, 46, 0.8],
        [32, 38, 0.85],
      ]),
      one(S.eggplant, 1.25, 19),
    ],
    pumpkin: [
      'Pumpkin',
      95,
      7,
      180,
      0,
      0,
      2,
      [2],
      '#FCE0C2',
      '#F6EBD0',
      'One in ten grows giant and sells for double.',
      {
        mid: () =>
          sw(vleaf(18, 54, 1.05, -24) + vleaf(46, 54, 1.05, 24, G.l) + vleaf(32, 46, 1.1, 0), 0, 1.5) +
          flower5(32, 58, 0.9, '#F9B53C', '#B5701A', '#F0A93A'),
        ripe: () =>
          sw(
            vleaf(11, 46, 1.1, -30) +
              vleaf(53, 46, 1.1, 30, G.l) +
              vleaf(24, 33, 1, -10, G.l) +
              vleaf(42, 33, 1, 12),
            0,
            1.6,
          ) + `<g class="pa-wob">${S.pumpkin(32, 49, 1.15)}</g>`,
      },
      one(S.pumpkin, 1, 23),
    ],
    saffron: [
      'Saffron crocus',
      90,
      4,
      144,
      0,
      0,
      3,
      [2],
      '#E9E0FA',
      '#A9713C',
      'Three threads a flower. Worth more than me.',
      flowers(
        S.crocus,
        '#9A7BE0',
        [
          [-16, 46],
          [-6, 38, 1.05],
          [6, 46],
          [16, 38, 1.05],
        ],
        1,
      ),
      () =>
        stem('M20 37V24', G.m, 2.2) +
        leaf(20, 37, 16, -26, G.l, G.d, 0.2) +
        leaf(20, 37, 16, 26, G.l, G.d, 0.2) +
        S.crocus(20, 22, 1.25),
    ],
    cranberry: [
      'Cranberries',
      120,
      5,
      50,
      2,
      5,
      3,
      [2],
      '#FAD6DA',
      '#7E2348',
      'Tart now, sweet at the bakery.',
      bushy(
        S.cranberry,
        [
          [17, 47, 0.85],
          [46, 46, 0.85],
          [31, 36, 0.9],
          [32, 55, 0.85],
        ],
        '#4F8F45',
        '#7FB455',
      ),
      one(S.cranberry, 1.65),
    ],
    olive: [
      'Olive tree',
      280,
      8,
      62,
      3,
      0,
      3,
      [2, 3],
      '#E6EAD0',
      '#5E4A2A',
      'Older than the road, if you let it.',
      tree(
        S.olive,
        '#8FA878',
        '#BACBA3',
        '#55683F',
        [
          [17, 30, 0.85],
          [26, 35, 0.85],
          [37, 34, 0.85],
          [47, 28, 0.85],
        ],
        '#8C7A62',
        1,
      ),
      () =>
        stem('M8 12Q20 10 32 16', '#7A6A4A', 2.2) +
        leaf(12, 12, 11, -150, '#9DB585', '#55683F') +
        leaf(26, 14, 11, 20, '#9DB585', '#55683F') +
        S.olive(16, 24, 1.35) +
        S.olive(27, 27, 1.35),
    ],
    turnip: [
      'Turnips',
      18,
      2,
      31,
      0,
      0,
      1,
      [3],
      '#EFE0F3',
      '#7E4A2A',
      'Sweeter after a frost.',
      root(S.turnip, bt, 1),
      () => broadP('#8CC75E', '#5FA544') + S.turnip(20, 23, 1.05),
    ],
    spinach: [
      'Spinach',
      22,
      2,
      37,
      0,
      0,
      1,
      [3],
      '#D9EED2',
      '#C9B08A',
      'Does not mind the snow one bit.',
      head(S.spinach, 1.45),
      one(S.spinach, 1.25, 22),
    ],
    leek: [
      'Leeks',
      34,
      4,
      64,
      0,
      0,
      1,
      [2, 3],
      '#E9F1D0',
      '#3E3A36',
      'Israel missed these in the wilderness.',
      {
        mid: () => [-12, 0, 12].map((d, i) => sw(S.leek(32 + d, 58, 0.62), i * 0.12, 2)).join(''),
        ripe: () =>
          [-15, 15, 0].map((d, i) => sw(S.leek(32 + d, 52, i === 2 ? 1.15 : 1), i * 0.12, 2.2)).join(''),
      },
      () => at(20, 23, S.leek(0, 0, 0.95), 18),
    ],
    coriander: [
      'Coriander',
      28,
      2,
      15,
      1,
      4,
      2,
      [3],
      '#F3EDF5',
      '#C9A05A',
      'Manna looked like its seed.',
      flowers(
        S.umbel,
        '#fff',
        [
          [-17, 32, 0.85],
          [-5, 24, 0.95],
          [8, 30, 0.85],
          [19, 25, 0.9],
        ],
        1,
      ),
      () =>
        stem('M20 37V22', G.m, 2) +
        leaf(20, 34, 10, -46, G.l) +
        leaf(20, 32, 10, 46, G.l) +
        S.umbel(20, 24, 1.25),
    ],
    parsnip: [
      'Parsnips',
      45,
      4,
      83,
      0,
      0,
      2,
      [3],
      '#FBF0D0',
      '#C9A85A',
      'Frost makes them sugar.',
      root(S.parsnip, top, 0.95, 4),
      () =>
        at(20, 8, broadP('#8CC75E', '#5FA544').replace(/translate\(20 14\)/, 'translate(0 6)')) +
        S.parsnip(20, 20, 1.1),
    ],
    peas: [
      'Snow peas',
      50,
      3,
      30,
      2,
      4,
      2,
      [3],
      '#DDF3D6',
      '#9CCB74',
      'Named for exactly this weather.',
      bushy(
        (x, y, k, r) => S.bean(x, y, k, r, '#A6DB7C', '#3F8A38'),
        [
          [18, 43, 1, 8],
          [46, 42, 1, -8],
          [29, 31, 1, 4],
          [39, 53, 0.9, -6],
        ],
        '#6DB24C',
        '#9AD676',
        stake,
      ),
      () => S.bean(14, 20, 1.25, 18, '#A6DB7C', '#3F8A38') + S.bean(26, 20, 1.25, -10, '#A6DB7C', '#3F8A38'),
    ],
    kale: [
      'Kale',
      60,
      4,
      38,
      2,
      4,
      2,
      [3],
      '#D5EBE1',
      '#4A3A30',
      'Cut it, thank it, cut it again.',
      head(S.kale, 1.35),
      one(S.kale, 1.15, 22),
    ],
    snowdrop: [
      'Snowdrops',
      80,
      6,
      158,
      0,
      0,
      3,
      [3],
      '#E6F0F8',
      '#F0E6D2',
      'The first to say winter will not last.',
      {
        mid: () =>
          [-12, 0, 12]
            .map((d, i) =>
              sw(
                leaf(32 + d, 62, 20, -10, G.l, G.d, 0.2) + leaf(32 + d, 62, 20, 12, G.m, G.d, 0.2),
                i * 0.12,
              ),
            )
            .join(''),
        ripe: () =>
          [-18, -6, 7, 18]
            .map((d, i) =>
              sw(
                leaf(32 + d * 0.8, 62, 24, d < 0 ? -14 : 14, G.l, G.d, 0.18) +
                  stem(`M${32 + d * 0.7} 62Q${32 + d * 0.8} 30 ${32 + d + 3} ${26 + (i % 2) * 7}`, G.m, 2) +
                  S.snowdrop(32 + d + 3, 30 + (i % 2) * 7, 1.05),
                i * 0.15,
                3,
              ),
            )
            .join(''),
      },
      () =>
        stem('M16 38Q14 14 22 10', G.m, 2.2) +
        leaf(16, 38, 20, -20, G.l, G.d, 0.2) +
        leaf(16, 38, 18, 16, G.m, G.d, 0.2) +
        S.snowdrop(23, 14, 1.45),
    ],
    citron: [
      'Citron tree',
      340,
      10,
      78,
      3,
      0,
      4,
      [3, 0],
      '#FBF3C0',
      '#F2E6C0',
      'Fruit in the snow. Every town wants one.',
      tree(S.citron, '#4F9A4A', '#86C75B', '#2F6B33', [
        [18, 30, 0.75],
        [33, 35, 0.85],
        [47, 28, 0.75],
      ]),
      () => leaf(20, 12, 11, 42, G.l) + S.citron(20, 22, 1.35),
    ],
  }
  function broadP(a, b, o) {
    return at(20, 14, [-34, 0, 34].map((r, i) => leaf(0, 2, 14, r, i % 2 ? a : b, o || G.d, 0.36)).join(''))
  }
  function gl(n) {
    return at(
      20,
      14,
      [-14, 0, 14]
        .map(
          (r, i) =>
            `<path d="M-1.500 0L0-13 1.500 0Z" transform="rotate(${r})" fill="${i % 2 ? '#86C75B' : '#5FA544'}" stroke="${G.d}" stroke-width="1"/>`,
        )
        .join(''),
    )
  }
  Object.entries(N).forEach(([k, [name, price, n, sell, re, picks, ch, s, bg, sc, tip, art, pic]]) => {
    C[k] = Object.assign({ name, price, n, sell, ch, s, bg, tip }, re ? { re, picks } : {}, art)
    A.seedCol[k] = sc
    P[k] = pic
  })
  /* the first eight, placed in the year */
  Object.assign(C.wheat, { s: [0, 1, 2] })
  Object.assign(C.carrot, { s: [0, 2] })
  Object.assign(C.flax, { s: [0] })
  Object.assign(C.cucumber, { s: [1], ch: 1 })
  Object.assign(C.melon, { s: [1], giant: 1 })
  C.pumpkin.giant = 1
  Object.assign(C.grapes, { s: [1, 2] })
  Object.assign(C.pomegranate, {
    name: 'Pomegranate tree',
    s: [2],
    tree: 1,
    ch: 4,
    price: 300,
    n: 9,
    sell: 96,
    re: 4,
    picks: 0,
    tip: 'Rows of these crowned the temple pillars.',
  })
  Object.assign(C.fig, { s: [1, 2], tree: 1 })
  A.ORDER.length = 0
  A.ORDER.push(...Object.keys(C).sort((a, b) => C[a].price - C[b].price || (a < b ? -1 : 1)))
  A.inSeason = (k, i) => C[k].s.includes(i)
  A.seasonal = (i) => A.ORDER.filter((k) => A.inSeason(k, i))
  /* mixed seeds: a handful of whatever the wind left. Not in ORDER, never sold */
  const pip = (x, y, r, c, o, l, k = 1) =>
    at(
      x,
      y,
      `<path d="M0-6.500C4.500-4 5.500 1 3.500 4.500 2 7-2 7-3.500 4.500-5.500 1-4.500-4 0-6.500Z" fill="${c}" stroke="${o}" stroke-width="1.400" stroke-linejoin="round"/><path d="M-1.500-2Q-2.500 1-1 3.500" stroke="${l}" stroke-width="1.300" fill="none" stroke-linecap="round"/>`,
      r,
      k,
    )
  P.mixed = (small) =>
    small
      ? pip(11, 13, -28, '#4F9A3F', '#22562A', '#A9DB86', 1.8) +
        pip(29, 13, 28, '#A8446A', '#561230', '#E9A0B8', 1.8) +
        pip(20, 29, -8, '#E0922E', '#87480F', '#FBD08A', 1.8)
      :
    pip(11, 12, -28, '#4F9A3F', '#22562A', '#A9DB86') +
    pip(24, 10, 18, '#A8446A', '#561230', '#E9A0B8') +
    pip(33, 20, 60, '#8E5A2A', '#4A2A10', '#D9A66A') +
    pip(19, 23, -8, '#E0922E', '#87480F', '#FBD08A') +
    pip(8, 27, 40, '#EADCB4', '#8A7440', '#fff') +
    pip(29, 31, -30, '#3E8A62', '#1F4F3D', '#9BE6C2') +
    pip(17, 35, 75, '#7C5BB8', '#3E2A6E', '#C9B4F0')
  C.mixed = {
    name: 'Mixed',
    price: 0,
    n: 2,
    sell: 0,
    ch: 1,
    s: [0, 1, 2, 3],
    mix: 1,
    bg: '#EFE3C4',
    tip: 'Surprise me.',
  }
  A.seedCol.mixed = ['#4F9A3F', '#E0922E', '#A8446A', '#7C5BB8', '#EADCB4']
  /* the watering can. lv/cap = how full it is; the water stands that high in the can */
  let cn = 0
  A.can = (lv, cap = 8, w = 31) => {
    const i = 'can' + ++cn,
      h = 15.5 * Math.max(0, Math.min(1, lv / cap))
    return `<svg class="can9" width="${w}" height="${w * 0.94}" viewBox="0 0 32 30" aria-hidden="true"><defs><clipPath id="${i}"><path d="M10.500 11H27.500L26 27H12Z"/></clipPath></defs><path d="M13 11Q13 3.500 19 3.500T25.500 10" fill="none" stroke="#57657A" stroke-width="2.400"/><path d="M11 17L4 9.500M2 12L6.500 7" stroke="#57657A" stroke-width="2.700" stroke-linecap="round"/><path d="M10.500 11H27.500L26 27H12Z" fill="#F4F8FB"/><g clip-path="url(#${i})"><g class="lv9" style="transform:translateY(${(27 - h).toFixed(2)}px)"><path d="M6 0H32V20H6Z" fill="#4FA9E0"/><path d="M6 .700H32" stroke="#A9DBF6" stroke-width="1.400"/></g></g><g stroke="#57657A" stroke-width="1" opacity=".55">${[1, 2, 3, 4, 5, 6, 7].map((k) => `<path d="M${27.4 - k * 0.02} ${27 - k * 2}h-${k % 2 ? 2.2 : 3.6}"/>`).join('')}</g><path d="M10.500 11H27.500L26 27H12Z" fill="none" stroke="#57657A" stroke-width="2" stroke-linejoin="round"/></svg>`
  }
})()

PA.canLv = (svg, lv, cap = 8) => {
  const g = svg && svg.querySelector('.lv9')
  if (g) g.style.transform = `translateY(${(27 - 15.5 * Math.max(0, Math.min(1, lv / cap))).toFixed(2)}px)`
}
/* energy when eaten. Fruit gives most. Grain, flowers and a few others are not food until someone cooks them */
Object.entries({
  radish: 6,
  carrot: 9,
  lettuce: 9,
  beans: 8,
  cabbage: 20,
  strawberry: 15,
  apricot: 22,
  mint: 4,
  cucumber: 10,
  tomato: 11,
  pepper: 12,
  corn: 14,
  sunflower: 16,
  melon: 45,
  blueberry: 18,
  grapes: 16,
  fig: 26,
  beet: 9,
  pumpkin: 40,
  cranberry: 15,
  olive: 16,
  pomegranate: 36,
  turnip: 7,
  spinach: 9,
  leek: 12,
  parsnip: 15,
  peas: 9,
  kale: 12,
  citron: 28,
}).forEach(([k, e]) => (PA.C[k].eat = e))
