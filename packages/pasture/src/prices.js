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
    repair: 300 /* one missed day of the shared streak */,
    wood10: 60,
    stone10: 80,
    ordBase: [0, 30, 45, 70, 100, 130],
    ordMul: 1.5 /* Hattie: size of an order by chapter, and what she pays over market */,
    orders: (g) =>
      Math.min(3, 1 + g) /* one order a day, one more for each Today goal finished, up to 3 */,
    /* Tabitha's clothes: [price, the chapter that opens it]. The halo is never sold. Wool is a dye: 400, dark or rare 2,500 */
    wear: {
      'neck:bandana': [120, 1],
      'hat:beanie': [160, 1],
      'neck:bow': [180, 1],
      'glasses:round': [220, 1],
      'hat:straw': [600, 2],
      'neck:scarf': [650, 2],
      'hat:party': [750, 2],
      'glasses:sun': [950, 2],
      'glasses:heart': [2100, 3],
      'hat:headcloth': [2250, 3],
      'neck:bell': [2500, 3],
      'hat:flowers': [2800, 3],
      'hat:crown': [10000, 4],
      'wool:cream': [400, 1],
      'wool:butter': [400, 1],
      'wool:peach': [400, 1],
      'wool:pink': [400, 1],
      'wool:sky': [400, 1],
      'wool:mint': [400, 1],
      'wool:mocha': [400, 1],
      'wool:lav': [2500, 1],
      'wool:char': [2500, 1],
      'wool:choc': [2500, 1],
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
