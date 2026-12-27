import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Alert, Linking } from 'react-native'
import type { Pro } from '../lib/pro'
import { ProGate } from './ProGate'

type Options = { wanted: () => boolean; onShown: () => void }
const mockShow = jest.fn<(placement: string, o: Options) => Promise<boolean>>()
const mockClose = jest.fn()
jest.mock('../lib/superwall', () => ({
  showPaywall: (p: string, o: Options) => mockShow(p, o),
  closePaywall: () => mockClose(),
}))
const mockRefresh = jest.fn(async () => {})
jest.mock('../lib/pro', () => ({
  SILENT_MS: 6000,
  refreshPro: () => mockRefresh(),
  getDevPro: () => 'real',
}))
const mockRestore = jest.fn<() => Promise<boolean>>()
const mockHelp = jest.fn(async () => {})
jest.mock('../hooks/use-help', () => ({ useHelp: () => mockHelp }))
jest.mock('../lib/purchases', () => ({
  privacyUrl: () => 'https://p.example',
  termsUrl: () => 'https://t.example',
  restore: () => mockRestore(),
}))
const mockSignOut = jest.fn(async () => ({ error: null }))
jest.mock('../lib/supabase', () => ({ supabase: { auth: { signOut: () => mockSignOut() } } }))
jest.mock('../services/notifications', () => ({ unregisterPush: async () => {} }))
jest.mock('../services/profile', () => ({ deleteAccount: jest.fn() }))

const NONE: Pro = {
  open: false,
  store: 'answered',
  known: { pro: false, until: null, sandbox: false },
}
const STORE = 'We could not reach the store. Try again.'
beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  mockShow.mockReset().mockResolvedValue(true)
})
afterEach(() => {
  jest.useRealTimers()
})

describe('the page before the app', () => {
  it('opens the paywall over itself, once; closed again, the page is there with "See plans"', async () => {
    const view = await render(<ProGate pro={NONE} />)
    expect(mockShow.mock.calls.map((c) => c[0])).toEqual(['pro_gate'])
    expect(screen.getByText('Your pasture is ready.')).toBeTruthy()
    await view.rerender(<ProGate pro={{ ...NONE }} />)
    expect(mockShow).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByTestId('see-plans'))
    expect(mockShow).toHaveBeenCalledTimes(2)
    expect(screen.queryByText(STORE)).toBeNull()
  })

  it('does not open it before the store has said there is no subscription', async () => {
    const view = await render(<ProGate pro={{ open: false, store: 'asking', known: null }} />)
    expect(mockShow).not.toHaveBeenCalled()
    await view.rerender(<ProGate pro={{ open: false, store: 'silent', known: null }} />)
    expect(mockShow).not.toHaveBeenCalled()
    expect(screen.getByText(STORE)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('see-plans')) // tries both again
    expect(mockRefresh).toHaveBeenCalled()
    expect(mockShow).toHaveBeenCalledTimes(1)
  })

  it('a store that hangs holds "See plans" for some seconds, not longer', async () => {
    mockRefresh.mockReturnValueOnce(new Promise(() => undefined))
    await render(<ProGate pro={{ open: false, store: 'silent', known: null }} />)
    await fireEvent.press(screen.getByTestId('see-plans'))
    expect(screen.getByTestId('see-plans')).toBeDisabled()
    await act(async () => void (await jest.advanceTimersByTimeAsync(6000)))
    expect(mockShow).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('see-plans')).not.toBeDisabled()
  })

  it('says so when there is nothing to show, until something is', async () => {
    mockShow.mockResolvedValue(false)
    await render(<ProGate pro={NONE} />)
    expect(await screen.findByText(STORE)).toBeTruthy()
    await act(async () => mockShow.mock.calls[0][1].onShown()) // it came late
    expect(screen.queryByText(STORE)).toBeNull()
  })

  it.each([
    [true, 'Your test subscription has ended. Start it again, it is free while testing.'],
    [false, 'Your subscription has ended.'],
  ])('says that it has ended (sandbox: %s)', async (sandbox, words) => {
    await render(<ProGate pro={{ ...NONE, known: { pro: false, until: 1, sandbox } }} />)
    expect(screen.getByText(words)).toBeTruthy()
  })

  it('has every way out: restore, help, log out, delete, privacy, terms', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never)
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    await render(<ProGate pro={NONE} />)
    for (const [label, url] of [
      ['Privacy', 'https://p.example'],
      ['Terms', 'https://t.example'],
    ]) {
      await fireEvent.press(screen.getByLabelText(label))
      expect(open).toHaveBeenLastCalledWith(url)
    }
    await fireEvent.press(screen.getByLabelText('Get help'))
    expect(mockHelp).toHaveBeenCalledTimes(1)
    mockRestore.mockResolvedValue(true)
    await fireEvent.press(screen.getByLabelText('Restore purchases'))
    expect(alert).toHaveBeenLastCalledWith('Purchases restored', undefined)
    await fireEvent.press(screen.getByLabelText('Delete account'))
    expect(alert).toHaveBeenLastCalledWith('Delete account?', expect.any(String), expect.any(Array))
    await fireEvent.press(screen.getByLabelText('Log out'))
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })

  it('asks now and then for a gift nobody told the phone of; once in, a paywall that is still up is closed', async () => {
    const view = await render(<ProGate pro={NONE} />)
    await act(async () => void jest.advanceTimersByTime(20_000))
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    const { wanted } = mockShow.mock.calls[0][1]
    expect(wanted()).toBe(true)
    await view.unmount()
    expect(wanted()).toBe(false)
    expect(mockClose).not.toHaveBeenCalled() // a purchase closes it itself
    jest.advanceTimersByTime(3000)
    expect(mockClose).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(60_000)
    expect(mockRefresh).toHaveBeenCalledTimes(1)
  })
})
