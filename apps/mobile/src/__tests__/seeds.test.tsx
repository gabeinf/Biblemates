// Screen test for /seeds. Lives outside app/ so expo-router doesn't treat it as a route.
import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import Seeds from '../app/(main)/seeds'
import type { SeedEntry } from '../lib/seeds'

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }))
let mockRows: SeedEntry[]
let mockBalance = 12
jest.mock('../hooks/queries', () => ({
  useSeedBalance: () => ({ data: mockBalance }),
  useSeedHistory: () => ({ data: mockRows, isPending: false, isError: false }),
}))

const at = (h: number, d = 10) => new Date(2026, 11, d, h).toISOString()

beforeEach(() => {
  mockRows = []
  mockBalance = 12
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
    expect(screen.getByLabelText('Spent, −50 seeds')).toBeTruthy()
    expect(screen.getByText('+15')).toBeTruthy()
  })

  it('sells no streak freeze any more', async () => {
    mockBalance = 500
    await render(<Seeds />)
    expect(screen.queryByText(/freeze/i)).toBeNull()
  })
})
