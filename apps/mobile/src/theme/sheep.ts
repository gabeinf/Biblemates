/** Sheep creator palettes and art colours (the creator is its own little world: sky, sun and meadow). Hex lives here, never in screens. */
export const WOOLS = [
  { id: 'cream', hex: '#FEFAF5', label: 'Cream' },
  { id: 'butter', hex: '#FFE9A8', label: 'Butter' },
  { id: 'peach', hex: '#FFD2B8', label: 'Peach' },
  { id: 'pink', hex: '#FAD0DC', label: 'Rose' },
  { id: 'sky', hex: '#CFE8F7', label: 'Sky' },
  { id: 'lav', hex: '#DCD3F5', label: 'Lilac' },
  { id: 'mint', hex: '#CDEBCB', label: 'Mint' },
  { id: 'char', hex: '#6E6E78', label: 'Charcoal' },
  { id: 'mocha', hex: '#C9A88A', label: 'Mocha' },
  { id: 'choc', hex: '#6B4331', label: 'Chocolate' },
] as const
export const SKINS = [
  { id: 'tan', hex: '#DDA986', label: 'Tan' },
  { id: 'caramel', hex: '#C98F63', label: 'Caramel' },
  { id: 'cocoa', hex: '#8E5B3C', label: 'Cocoa' },
  { id: 'rose', hex: '#F0B7A4', label: 'Rose' },
  { id: 'stone', hex: '#B9B3AE', label: 'Stone' },
  { id: 'snow', hex: '#F6E7D8', label: 'Snow' },
] as const
export const RINGS = [
  { id: 'sun', hex: '#F6C443', label: 'Sun' },
  { id: 'amber', hex: '#F29A4A', label: 'Amber' },
  { id: 'coral', hex: '#E57045', label: 'Coral' },
  { id: 'berry', hex: '#D9534A', label: 'Berry' },
  { id: 'iris', hex: '#6C7BD9', label: 'Iris' },
  { id: 'sky', hex: '#5AA5D8', label: 'Sky' },
  { id: 'leaf', hex: '#5DAE48', label: 'Leaf' },
  { id: 'sand', hex: '#B9A27A', label: 'Sand' },
] as const
export const sheepColors = {
  /** Laid over the sheep to darken it. */
  shade: '#000000',
  ink: '#2B1B12',
  blush: { none: '#F3E6CF', pink: '#FF9AAE', coral: '#FF8E72' },
  boy: '#2F86E0',
  girl: '#EC5C8C',
  sky: '#CFE9F7',
  title: '#3C6E8E',
  tile: '#FFFFFF',
  panel: '#FFFBF0',
  chip: '#EFE6D2',
  chipInk: '#7A6A4C',
  glass: 'rgba(255,255,255,0.7)',
  glassRing: 'rgba(255,255,255,0.6)',
  dotLine: 'rgba(0,0,0,0.12)',
} as const
