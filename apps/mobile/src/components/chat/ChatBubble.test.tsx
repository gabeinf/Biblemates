import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import ChatBubble from './ChatBubble'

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
})
