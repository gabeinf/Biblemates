// Native modules that Jest can't load. Each library ships its own mock.
import { jest } from '@jest/globals'
import 'react-native-gesture-handler/jestSetup'

jest.mock('react-native-keyboard-controller', () =>
  require('react-native-keyboard-controller/jest'),
)
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
)
jest.mock('react-native-reanimated', () => require('./jest.reanimated').reanimatedStub())
jest.mock('@rive-app/react-native', () => require('./jest.rive').riveStub())
jest.mock('./src/hooks/use-sheep-file', () => ({
  useSheepFile: () => require('./jest.rive').sheepFile(),
  loadSheepFile: () => require('./jest.rive').loadSheepFile(),
}))
// Crash reporting is off in tests (and its package is ESM that Jest can't load).
jest.mock('@sentry/react-native', () => ({ init: () => {}, addBreadcrumb: () => {} }))
// Contacts and texting are native. Tests that care mock them themselves; the rest see a device without either.
jest.mock('expo-contacts', () => ({
  isAvailableAsync: async () => false,
  requestPermissionsAsync: async () => ({ status: 'denied' }),
  getContactsAsync: async () => ({ data: [] }),
  PermissionStatus: { GRANTED: 'granted' },
  Fields: { Name: 'name', PhoneNumbers: 'phoneNumbers' },
}))
jest.mock('expo-sms', () => ({
  isAvailableAsync: async () => false,
  sendSMSAsync: async () => ({ result: 'unknown' }),
}))
// Skia's own mock, on an engine that loads only where a test asks for it: `await loadSkia()` (jest.skia.ts).
jest.mock('@shopify/react-native-skia', () => require('./jest.skia').skiaStub())
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (f: (...a: unknown[]) => unknown, ...a: unknown[]) => f(...a),
}))
