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

export function riveStub() {
  const React = require('react')
  const { View } = require('react-native')
  return {
    Fit: { Cover: 'cover', Contain: 'contain' },
    Alignment: { BottomCenter: 'bottomCenter', Center: 'center' },
    RiveView: () => React.createElement(View, { testID: 'rive-view' }),
    useRiveFile: () => ({
      riveFile: failure.error ? null : {},
      isLoading: false,
      error: failure.error,
    }),
    useViewModelInstance: () => ({ instance: viewModelInstance, isLoading: false, error: null }),
    useRiveTrigger: (name: string, _vmi: unknown, params?: { onTrigger?: () => void }) => {
      triggers[name] = params?.onTrigger ?? (() => undefined)
      return { trigger: jest.fn(), error: null }
    },
  }
}
