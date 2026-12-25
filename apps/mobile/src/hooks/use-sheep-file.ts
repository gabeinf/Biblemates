import { useEffect, useState } from 'react'
import { RiveFileFactory, type RiveFile } from '@rive-app/react-native'

/** sheep.riv is 1.9 MB and Circle shows up to 16 sheep: `useRiveFile` would parse it once per view, so all of them share one load. */
let loading: Promise<RiveFile> | null = null
let loaded: RiveFile | null = null

/** The shared load. Rejects when the file is broken; the next call tries again. */
export const loadSheepFile = () =>
  (loading ??= RiveFileFactory.fromSource(require('../../assets/rive/sheep.riv'), undefined).then(
    (f) => (loaded = f),
    (e: unknown) => {
      loading = null // the next sheep tries again
      console.warn('sheep.riv did not load', e)
      throw e
    },
  ))

/** The shared sheep.riv: null until it is ready, `failed` when this view should show its fallback. */
export function useSheepFile(): { file: RiveFile | null; failed: boolean } {
  const [state, setState] = useState({ file: loaded, failed: false })
  useEffect(() => {
    if (state.file) return
    let live = true
    loadSheepFile().then(
      (file) => live && setState({ file, failed: false }),
      () => live && setState({ file: null, failed: true }),
    )
    return () => void (live = false)
  }, [state.file])
  return state
}
