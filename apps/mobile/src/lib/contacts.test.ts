import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { MAX_FRIENDS, loadContacts, toFriends, toggleFriend } from './contacts'

// Only what the package's current API has: its old functions are still exported, and throw.
jest.mock('expo-contacts', () => ({
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  Contact: { getAllDetails: jest.fn(async () => []) },
  ContactField: { FULL_NAME: 'fullName', PHONES: 'phones' },
}))
const mockContacts = jest.requireMock('expo-contacts') as {
  requestPermissionsAsync: jest.Mock<() => Promise<{ granted: boolean }>>
  Contact: { getAllDetails: jest.Mock<(fields: string[]) => Promise<unknown[]>> }
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('toFriends', () => {
  it('keeps named contacts, A to Z, each with its first phone number', () => {
    const friends = toFriends([
      {
        id: '2',
        fullName: 'Sam Okafor',
        phones: [{ number: '555-0102' }, { number: '555-0103' }],
      },
      { id: '1', fullName: 'Ruth Ames' },
      { id: '3', fullName: '  ' },
      { id: '', fullName: 'No id' },
    ])
    expect(friends).toEqual([
      { id: '1', name: 'Ruth Ames', phone: undefined },
      { id: '2', name: 'Sam Okafor', phone: '555-0102' },
    ])
  })
})

describe('toggleFriend', () => {
  const f = (n: number) => ({ id: String(n), name: `Friend ${n}` })

  it('picks and drops a friend', () => {
    const one = toggleFriend([], f(1))
    expect(one).toEqual([f(1)])
    expect(toggleFriend(one, f(1))).toEqual([])
  })

  it('stops at ten', () => {
    const ten = Array.from({ length: MAX_FRIENDS }, (_, i) => f(i))
    expect(toggleFriend(ten, f(99))).toHaveLength(MAX_FRIENDS)
    expect(toggleFriend(ten, f(3))).toHaveLength(MAX_FRIENDS - 1)
  })
})

describe('loadContacts', () => {
  it('asks the OS only when called, then reads names and phones', async () => {
    mockContacts.Contact.getAllDetails.mockResolvedValueOnce([
      { id: '1', fullName: 'Ruth Ames', phones: [{ number: '555' }] },
    ])
    expect(mockContacts.requestPermissionsAsync).not.toHaveBeenCalled()
    expect(await loadContacts()).toEqual({
      status: 'granted',
      friends: [{ id: '1', name: 'Ruth Ames', phone: '555' }],
    })
    expect(mockContacts.requestPermissionsAsync).toHaveBeenCalledTimes(1)
    expect(mockContacts.Contact.getAllDetails).toHaveBeenCalledWith(['fullName', 'phones'])
  })

  it('denied: no contacts are read', async () => {
    mockContacts.requestPermissionsAsync.mockResolvedValueOnce({ granted: false })
    expect(await loadContacts()).toEqual({ status: 'denied' })
    expect(mockContacts.Contact.getAllDetails).not.toHaveBeenCalled()
  })

  it('a failure: never throws', async () => {
    mockContacts.Contact.getAllDetails.mockRejectedValueOnce(new Error('boom'))
    expect(await loadContacts()).toEqual({ status: 'unavailable' })
  })
})
