// Native modules that Jest can't load. Each library ships its own mock.
import { jest } from '@jest/globals'

jest.mock('react-native-keyboard-controller', () =>
  require('react-native-keyboard-controller/jest'),
)
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
)
jest.mock('react-native-reanimated', () => require('./jest.reanimated').reanimatedStub())
jest.mock('@rive-app/react-native', () => require('./jest.rive').riveStub())
// Crash reporting is off in tests (and its package is ESM that Jest can't load).
jest.mock('@sentry/react-native', () => ({ init: () => {}, addBreadcrumb: () => {} }))
