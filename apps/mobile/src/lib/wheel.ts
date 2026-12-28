/** Pure helpers for the snapping wheel picker (components/WheelPicker). */

/** Index of the row centred at scroll `offset`, clamped to the list. */
export function wheelIndex(offset: number, rowHeight: number, count: number): number {
  if (count <= 0) return 0
  const i = Math.round(offset / rowHeight)
  return Math.min(count - 1, Math.max(0, i))
}
