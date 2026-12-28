import { expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import * as SplashScreen from 'expo-splash-screen'
import { MissingSettings } from './MissingSettings'

jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(async () => {}) }))
jest.mock('expo-sqlite/localStorage/install', () => ({}))
jest.mock('expo-secure-store', () => ({}))

it('names what is missing, and the splash is gone', async () => {
  await render(<MissingSettings names={['A', 'B']} />)
  expect(screen.getByText(/made without A and B\./)).toBeTruthy()
  expect(SplashScreen.hideAsync).toHaveBeenCalled()
})

it.each([
  [undefined, undefined, ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY']],
  ['abc.supabase.co', 'key', ['EXPO_PUBLIC_SUPABASE_URL']],
  ['https://abc.supabase.co', 'key', []],
])('a build with %s and %s starts, and lists the rest', (url, key, names) => {
  if (url) process.env.EXPO_PUBLIC_SUPABASE_URL = url
  else delete process.env.EXPO_PUBLIC_SUPABASE_URL
  if (key) process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key
  else delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  Object.assign(globalThis, {
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  })
  jest.isolateModules(() => {
    const lib = require('../lib/supabase') as typeof import('../lib/supabase')
    expect(lib.missingSettings).toEqual(names)
  })
})
