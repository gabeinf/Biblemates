// Screen test for /seeds. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Seeds from '../app/(main)/seeds'
import type { SeedEntry } from '../lib/seeds'

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }))
let mockRows: SeedEntry[]
let mockBalance = 12
let mockBanked: number | undefined = 0
const mockBuy = jest.fn()
let mockBuyError: Error | null = null
jest.mock('../hooks/queries', () => ({
  useSeedBalance: () => ({ data: mockBalance }),
  useBankedFreezes: () => ({ data: mockBanked }),
  useBuyStreakFreeze: () => ({ mutate: mockBuy, isPending: false, error: mockBuyError }),
  useSeedHistory: () => ({ data: mockRows, isPending: false, isError: false }),
}))

const at = (h: number, d = 10) => new Date(2026, 11, d, h).toISOString()

beforeEach(() => {
  mockRows = []
  mockBalance = 12
  mockBanked = 0
  mockBuyError = null
  mockBuy.mockClear()
})

describe('Seeds screen', () => {
  it('shows the balance and how to earn, with an empty history', async () => {
    await render(<Seeds />)
    expect(screen.getByLabelText('12 seeds')).toBeTruthy()
    expect(screen.getByText(/10 seeds each day/)).toBeTruthy()
    expect(screen.getByText(/5 seeds for each reflection/)).toBeTruthy()
    expect(screen.getByText(/No seeds yet/)).toBeTruthy()
  })

  it('lists ledger rows grouped by day with accessible labels', async () => {
    mockRows = [
      { amount: 10, reason: 'day', ref: 'a', created_at: at(9) },
      { amount: 5, reason: 'reflection', ref: 'b', created_at: at(10) },
      { amount: -50, reason: 'spend', ref: 'c', created_at: at(9, 9) },
    ]
    await render(<Seeds />)
    expect(screen.queryByText(/No seeds yet/)).toBeNull()
    expect(screen.getByLabelText('Finished the day, +10 seeds')).toBeTruthy()
    expect(screen.getByLabelText('Shared a reflection, +5 seeds')).toBeTruthy()
    expect(screen.getByLabelText('Bought a streak freeze, −50 seeds')).toBeTruthy()
    expect(screen.getByText('+15')).toBeTruthy()
  })

  describe('streak freeze shop', () => {
    const buyButton = () => screen.getByRole('button', { name: 'Buy for 50 seeds' })

    it('is disabled and says how many seeds are missing when short', async () => {
      await render(<Seeds />)
      expect(screen.getByText('Banked: 0 of 2')).toBeTruthy()
      expect(screen.getByText('You need 38 more seeds.')).toBeTruthy()
      expect(buyButton().props.accessibilityState.disabled).toBe(true)
      fireEvent.press(buyButton())
      expect(mockBuy).not.toHaveBeenCalled()
    })

    it('is disabled with a reason at the cap, even with plenty of seeds', async () => {
      mockBalance = 500
      mockBanked = 2
      await render(<Seeds />)
      expect(screen.getByText('Banked: 2 of 2')).toBeTruthy()
      expect(screen.getByText(/already hold 2 freezes/)).toBeTruthy()
      expect(buyButton().props.accessibilityState.disabled).toBe(true)
    })

    it('waits for the banked count before allowing a purchase', async () => {
      mockBalance = 500
      mockBanked = undefined
      await render(<Seeds />)
      expect(screen.getByText('Checking your freezes…')).toBeTruthy()
      expect(buyButton().props.accessibilityState.disabled).toBe(true)
    })

    it('buys a freeze when affordable and under the cap', async () => {
      mockBalance = 50
      mockBanked = 1
      await render(<Seeds />)
      expect(buyButton().props.accessibilityState.disabled).toBe(false)
      fireEvent.press(buyButton())
      expect(mockBuy).toHaveBeenCalledTimes(1)
    })

    it('shows a retry message when the purchase fails', async () => {
      mockBalance = 50
      mockBuyError = new Error('insufficient seeds')
      await render(<Seeds />)
      expect(screen.getByText(/Couldn’t buy a freeze/)).toBeTruthy()
    })
  })
})
