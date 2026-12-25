export type Crop = {
  name: string
  price: number
  sell: number
  /** Nights to ripen; `re` nights between picks; `picks` 0 = forever. */
  n: number
  re?: number
  picks?: number
  ch?: number
  /** Seasons it grows in: 0 spring to 3 winter. */
  s: number[]
  mix?: number
  tree?: number
  giant?: number
  eat?: number
  tip?: string
}
export type Piece = {
  name: string
  /** 0: never sold. */
  price: number
  tip?: string
  pack?: number
  cat?: number
  line?: number
  flat?: number
  join?: number
  big?: [number, number]
  mk?: Record<string, number>
}
/** The art library, with every crop, piece, price and line of dialogue. Drawing functions return SVG strings for kit/parse. */
export const PA: { C: Record<string, Crop>; D: Record<string, Piece>; PIECES: string[]; E: any; [k: string]: any }
/** Small scenery drawn from its ground point, and the walking sheep: `qsvg(0-4)` is a whole drawing, the rest are groups. */
export const scenery: {
  qsvg(sheep: number): string
  tree(x: number, y: number, k?: number, leaf?: string, bloom?: string): string
  cottage(x: number, y: number, k: number, roof: number): string
  lamp(x: number, y: number, k?: number): string
  [k: string]: any
}
