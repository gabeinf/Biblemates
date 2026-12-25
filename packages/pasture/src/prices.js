import { PA } from './art/pa.js'
/* Every coin number in the pasture, in one place. Loaded after the art files, before pasture.js. The simulator (eco6.js) reads this same file.
   Aim: a seed pays back a little each night, so income comes from tending (water from Today goals, orders, picking), not from waiting. Growth of income flattens; prices of nice things do not. */
;(() => {
  const A = PA,
    C = A.C
  A.E = {
    goal: [0, 80, 900, 6000, 20000] /* coins earned that finish chapters 1 to 4 */,
    can: [300, 1800, 6000],
    cap: [8, 10, 13, 16] /* can upgrades and what each can holds */,
    sharp: 150,
    wide: 900,
    spout: 1200,
    bread: 40,
    coop: 1200,
    coopWood: 80,
    coopStone: 40,
    hen: 250,
    egg: 15,
    freeze: 150 /* a streak freeze, at Lydia's */,
    wood10: 60,
    stone10: 80,
    ordBase: [0, 30, 45, 70, 100, 130],
    ordMul: 1.5 /* Hattie: size of an order by chapter, and what she pays over market */,
    orders: (g) => Math.min(3, 1 + g) /* one order a day, one more for each Today goal finished, up to 3 */,
    /* Clothes (shop not built yet). Tier price bands; any new item takes the price of its tier */
    tier: {
      everyday: [120, 250],
      nice: [400, 700],
      fine: [1400, 2000],
      grand: [5000, 7500],
      heirloom: [15000, 20000],
    },
    clothes: {
      bandana: 120,
      beanie: 160,
      bow: 180,
      round: 220,
      straw: 420,
      scarf: 450,
      party: 500,
      sun: 650,
      heart: 1400,
      headcloth: 1500,
      bell: 1700,
      flowers: 1900,
      crown: 7000,
      halo: 0,
      dye: 400,
      dyeRare: 2500,
    },
  }
  /* fruit trees never need new seed, so each fruit is worth less and takes longer */
  const T = {
    apricot: [220, 4, 26],
    olive: [230, 4, 27],
    pomegranate: [280, 5, 42],
    fig: [290, 4, 28],
    citron: [300, 4, 29],
  }
  /* all other crops: seed prices stay, profit per night is squeezed into about 4 to 7 coins, in the same order as before */
  for (const k in C) {
    const c = C[k]
    if (!c.price || c.mix) continue
    if (T[k]) {
      ;[c.price, c.re, c.sell] = T[k]
      continue
    }
    const q = c.picks || 1,
      N = c.n + (q - 1) * (c.re || 0),
      old = (c.sell * q - c.price) / N
    c.sell = Math.round((c.price + (3.3 + 0.27 * old) * N) / q)
  }
  if (C.egg) C.egg.sell = A.E.egg
})()
