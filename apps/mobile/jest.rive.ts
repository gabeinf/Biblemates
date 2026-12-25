import { jest } from '@jest/globals'

/** Fake of @rive-app/react-native: records each trigger's onTrigger so a test can fire it. */
export const triggers: Record<string, () => void> = {}

/** Set `failure.error` to make the fake file fail to load. */
export const failure: { error: Error | null } = { error: null }

/** Records every property the app sets on the fake view-model instance: `vmValues['enum:hat']` etc. */
export const vmValues: Record<string, unknown> = {}
const prop = (kind: string, name: string) => ({ set: (v: unknown) => void (vmValues[`${kind}:${name}`] = v) })
const viewModelInstance = {
  numberProperty: (n: string) => prop('number', n),
  colorProperty: (n: string) => prop('color', n),
  enumProperty: (n: string) => prop('enum', n),
  booleanProperty: (n: string) => prop('boolean', n),
}

const file = {
  defaultArtboardViewModelAsync: async () => ({
    createDefaultInstanceAsync: async () => viewModelInstance,
  }),
}
/** Set `loading.gate` to a promise to keep the file from being ready. */
export const loading: { gate: Promise<unknown> | null } = { gate: null }
/** What `useSheepFile` gives in tests: loaded at once, or failed while `failure.error` is set. */
export const sheepFile = () =>
  failure.error
    ? { file: null, failed: true }
    : { file: loading.gate ? null : file, failed: false }
export const loadSheepFile = async () => {
  await loading.gate
  if (failure.error) throw failure.error
  return file
}

/** The props of every RiveView drawn since the test last cleared it. */
export const riveViews: Record<string, unknown>[] = []

export function riveStub() {
  const React = require('react')
  const { View } = require('react-native')
  return {
    Fit: { Cover: 'cover', Contain: 'contain' },
    ArtboardByName: (name: string) => ({ type: 'name', name }),
    Alignment: { BottomCenter: 'bottomCenter', Center: 'center' },
    RiveView: (props: Record<string, unknown>) => {
      riveViews.push(props)
      return React.createElement(View, { testID: 'rive-view' })
    },
    useRiveFile: () => ({
      riveFile: failure.error ? null : {},
      isLoading: false,
      error: failure.error,
    }),
    RiveFileFactory: { fromSource: jest.fn(async () => ({})) },
    useViewModelInstance: (
      _f: unknown,
      params?: { onInit?: (i: typeof viewModelInstance) => void },
    ) => {
      React.useState(() => params?.onInit?.(viewModelInstance)) // once per instance, like the real hook
      return { instance: viewModelInstance, isLoading: false, error: null }
    },
    useRiveTrigger: (name: string, _vmi: unknown, params?: { onTrigger?: () => void }) => {
      triggers[name] = params?.onTrigger ?? (() => undefined)
      return { trigger: jest.fn(), error: null }
    },
  }
}
