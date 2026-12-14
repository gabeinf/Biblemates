import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import ChatBubble, { sheepMoodFor } from './ChatBubble'

let mockMood: string | undefined
jest.mock('../ui/LambView', () => ({
  LambView: ({ mood }: { mood?: string }) => {
    mockMood = mood
    return null
  },
}))

describe('ChatBubble', () => {
  it('shows the crisis card with an apostrophe in its title', async () => {
    await render(
      <ChatBubble
        message={{
          id: '1',
          role: 'assistant',
          content: 'I hear you.',
          citations: [],
          crisis: true,
        }}
        onOpenPassage={jest.fn()}
      />,
    )
    expect(screen.getByText("You don't have to face this alone")).toBeTruthy()
    expect(screen.getByText('Call 988')).toBeTruthy()
  })

  it('sheep mood follows the stream: pending, streaming, done', async () => {
    const base = { id: '1', role: 'assistant' as const, citations: [], crisis: false, live: true }
    const view = await render(
      <ChatBubble message={{ ...base, content: '', streaming: true }} onOpenPassage={jest.fn()} />,
    )
    expect(mockMood).toBe('thinking')
    await view.rerender(
      <ChatBubble
        message={{ ...base, content: 'Peace', streaming: true }}
        onOpenPassage={jest.fn()}
      />,
    )
    expect(mockMood).toBe('idle')
    await view.rerender(
      <ChatBubble
        message={{ ...base, content: 'Peace.', streaming: false }}
        onOpenPassage={jest.fn()}
      />,
    )
    expect(mockMood).toBe('encouraging')
    expect(sheepMoodFor({ content: '', streaming: true })).toBe('thinking')
  })

  it('history messages get no sheep', async () => {
    mockMood = undefined
    await render(
      <ChatBubble
        message={{ id: '2', role: 'assistant', content: 'Old', citations: [], crisis: false }}
        onOpenPassage={jest.fn()}
      />,
    )
    expect(mockMood).toBeUndefined()
  })
})
