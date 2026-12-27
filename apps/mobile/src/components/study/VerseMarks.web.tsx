import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View, type ViewInstance } from 'react-native'
import type { Row } from '../../lib/reader-verses'
import { Shape, type VerseMarksProps } from './VerseShape'

type Place = { rows: Row[]; left: number; right: number }

/** The browser knows where each verse is, so it is asked instead of `onTextLayout`, which it does not have. */
export function VerseMarks({ marks, runs, style, width }: VerseMarksProps) {
  const host = useRef<ViewInstance>(null)
  const [places, setPlaces] = useState<Record<number, Place>>({})
  const lh = Number(StyleSheet.flatten(style)?.lineHeight)

  const wanted = marks.map((m) => m.verse).join()

  useEffect(() => {
    const box = (host.current as unknown as HTMLElement | null)?.parentElement
    if (!box || !wanted) return
    // hears of the box at once, and again whenever its text is laid out anew
    const seen = new ResizeObserver(() => {
      const o = box.getBoundingClientRect()
      const next: Record<number, Place> = {}
      for (const verse of wanted.split(',').map(Number)) {
        const rects = [
          ...(box.querySelector(`[data-testid="verse-${verse}"]`)?.getClientRects() ?? []),
        ]
        if (!rects.length) continue
        next[verse] = {
          rows: rects.map((r) => ({ y: (r.top + r.bottom - lh) / 2 - o.top, height: lh })),
          left: rects[0].left - o.left,
          right: rects.at(-1)!.right - o.left,
        }
      }
      setPlaces(next)
    })
    seen.observe(box)
    return () => seen.disconnect()
  }, [wanted, runs, lh])

  return (
    <View ref={host} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {marks.map(
        (m) =>
          places[m.verse] && (
            <Shape
              key={m.verse}
              {...places[m.verse]}
              verse={m.verse}
              color={m.color}
              width={width}
            />
          ),
      )}
    </View>
  )
}
