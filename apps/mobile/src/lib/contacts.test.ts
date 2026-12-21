import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { MAX_FRIENDS, loadContacts, toFriends, toggleFriend } from './contacts'

jest.mock('expo-contacts', () => ({
  isAvailableAsync: jest.fn(async () => true),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getContactsAsync: jest.fn(async (_o: unknown) => ({ data: [] as unknown[] })),
  PermissionStatus: { GRANTED: 'granted' },
  Fields: { Name: 'name', PhoneNumbers: 'phoneNumbers' },
}))
const mockContacts = jest.requireMock('expo-contacts') as {
  isAvailableAsync: jest.Mock<() => Promise<boolean>>
  requestPermissionsAsync: jest.Mock<() => Promise<{ status: string }>>
  getContactsAsync: jest.Mock<(o: unknown) => Promise<{ data: unknown[] }>>
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('toFriends', () => {
  it('keeps named contacts, A to Z, each with its first phone number', () => {
    const friends = toFriends([
      {
        id: '2',
        name: 'Sam Okafor',
        phoneNumbers: [{ number: '555-0102' }, { number: '555-0103' }],
      },
      { id: '1', name: 'Ruth Ames' },
      { id: '3', name: '  ' },
      { id: '', name: 'No id' },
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
    mockContacts.getContactsAsync.mockResolvedValueOnce({
      data: [{ id: '1', name: 'Ruth Ames', phoneNumbers: [{ number: '555' }] }],
    })
    expect(mockContacts.requestPermissionsAsync).not.toHaveBeenCalled()
    expect(await loadContacts()).toEqual({
      status: 'granted',
      friends: [{ id: '1', name: 'Ruth Ames', phone: '555' }],
    })
    expect(mockContacts.requestPermissionsAsync).toHaveBeenCalledTimes(1)
  })

  it('denied: no contacts are read', async () => {
    mockContacts.requestPermissionsAsync.mockResolvedValueOnce({ status: 'denied' })
    expect(await loadContacts()).toEqual({ status: 'denied' })
    expect(mockContacts.getContactsAsync).not.toHaveBeenCalled()
  })

  it('unavailable (web, a failure): never throws', async () => {
    mockContacts.isAvailableAsync.mockResolvedValueOnce(false)
    expect(await loadContacts()).toEqual({ status: 'unavailable' })
    mockContacts.getContactsAsync.mockRejectedValueOnce(new Error('boom'))
    expect(await loadContacts()).toEqual({ status: 'unavailable' })
  })
})
