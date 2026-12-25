/**
 * The one fill rule for every horizontal bar. `part` is value / total of the track, `height` the bar's own height
 * (the track has the same): 0 draws nothing, any progress is at least as wide as the bar is tall, full reaches the end.
 */
export function barFill(part: number, height: number) {
  'worklet'
  const p = part > 0 ? Math.min(1, part) : 0 // NaN (0 / 0) draws nothing too
  return {
    width: `${p * 100}%` as `${number}%`,
    minWidth: p ? height : 0,
    height,
    borderRadius: height / 2,
  }
}
