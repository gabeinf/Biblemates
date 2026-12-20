/**
 * Circle palette, from docs/circle-reference (circle.css, the template and icons-and-nav.js). Like Quests, the Circle
 * screen is drawn on a fixed dusk scene and cream panel, so these do not follow the ACTIVE_PALETTE roles.
 */
export const cc = {
  white: '#fff',
  // dusk scene
  skyTop: '#241B55',
  skyMid: '#7A3F86',
  skyLow: '#F29C5B',
  star: '#FFE27A',
  hillBack: '#3A2F6E',
  hillFront: '#4E6B4A',
  ground: '#5C8250',
  glow: '#FFB45A',
  // campfire
  fireShadow: '#00000030',
  logDark: '#7A4A28',
  logLight: '#A8693B',
  flameOuter: '#F0883E',
  flameMid: '#FFB84D',
  flameInner: '#FFE9A8',
  flameCore: '#FFD75E',
  // panel and cards
  panel: '#F3E7CF',
  cardEdge: '#00000012',
  flameTile: '#FFE9C8',
  title: '#3D3D3D',
  muted: '#8A8A8A',
  body: '#4A4A4A',
  chip: '#00000080',
  outline: '#1D1D2B',
  // members
  ring: '#F6C443',
  ringAsleep: '#D8CCB0',
  zBadge: '#8A7A5C',
  tick: '#5DAE48',
  name: '#5A4A2E',
  nudgeSent: '#A8742C',
  zz: '#FFE9A8',
  // buttons and tags
  tag: '#E0483E',
  pray: '#5DAE48',
  prayEdge: '#438832',
  prayDone: '#E5F2CE',
  prayDoneEdge: '#C9DDB1',
  prayDoneText: '#4E8B3A',
  cheer: '#F2B632',
  cheerEdge: '#C98F12',
  cheerText: '#5A3D00',
  cheerDone: '#FFF0C8',
  cheerDoneEdge: '#EBD08A',
  cheerDoneText: '#9A6B00',
  toast: '#3B2A5E',
  // sheep head (icons-and-nav.js `face`)
  headEar: '#A96F4E',
  headFace: '#DDA987',
  headWool: '#FFFDF8',
  headWoolEdge: '#E8DCCB',
  headInk: '#2A1C14',
  // tab bar on this screen
  tabBar: '#EADCC0F2',
  tabLabel: '#7A5C2E',
  tabActive: '#ffffff38',
} as const
