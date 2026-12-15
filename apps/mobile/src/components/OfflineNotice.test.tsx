import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { onlineManager } from '@tanstack/react-query'
import { OfflineNotice } from './OfflineNotice'
import { checkOnline } from '../lib/online'

afterEach(() => {
  onlineManager.setOnline(true)
  jest.restoreAllMocks()
})

describe('OfflineNotice', () => {
  it('renders nothing while online and appears when the app goes offline', async () => {
    await render(<OfflineNotice />)
    expect(screen.queryByText("You're offline")).toBeNull()
    await act(async () => onlineManager.setOnline(false))
    expect(screen.getByText("You're offline")).toBeTruthy()
  })

  it('offers Try again that runs onRetry', async () => {
    onlineManager.setOnline(false)
    const onRetry = jest.fn()
    await render(<OfflineNotice onRetry={onRetry} />)
    await fireEvent.press(screen.getByText('Try again'))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

describe('checkOnline', () => {
  it('marks offline when fetch throws and online again on any HTTP answer', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Network request failed'))
    expect(await checkOnline()).toBe(false)
    expect(onlineManager.isOnline()).toBe(false)
    fetchMock.mockResolvedValueOnce({ status: 401 } as Response)
    expect(await checkOnline()).toBe(true)
    expect(onlineManager.isOnline()).toBe(true)
  })
})
