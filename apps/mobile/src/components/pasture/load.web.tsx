import { lazy, Suspense, type ComponentProps } from 'react'
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web'
import type { PastureGame } from './PastureGame'
import { PastureWait } from './Wait'

const Game = lazy(async () => {
  await LoadSkiaWeb({
    locateFile: () => require('canvaskit-wasm/bin/full/canvaskit.wasm') as string,
  })
  return { default: (await import('./PastureGame')).PastureGame }
})

/** The game, once CanvasKit is there: Skia's web build reads it the moment it is imported. */
export const Pasture = (p: ComponentProps<typeof PastureGame>) => (
  <Suspense fallback={<PastureWait />}>
    <Game {...p} />
  </Suspense>
)
