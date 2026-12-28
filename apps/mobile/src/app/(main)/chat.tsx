/**
 * Scripture chat: a traditional chat (newest at the bottom, input pinned below).
 * Answers stream in from apps/server and the view glides along with them; Scripture references are
 * tappable and open the passage in the reader. Mood chips start a chat by
 * sending a normal message. History lives behind the clock icon (top right).
 * Nothing is sent before the player allowed it on the card (lib/chat-consent.ts); old chats stay readable without.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useQueryClient } from '@tanstack/react-query'
import { MOODS, type Mood, type MoodId } from '@biblemates/shared'
import { AI_TITLE, AiCard } from '../../components/chat/AiCard'
import ChatBubble, { type UiMessage } from '../../components/chat/ChatBubble'
import { qk, useConversationMessages } from '../../hooks/queries'
import { useAuthContext } from '../../hooks/use-auth-context'
import { useLeave } from '../../hooks/use-leave'
import { allowChat, chatAllowed, useChatAllowed } from '../../lib/chat-consent'
import { refreshPro } from '../../lib/pro'
import { ServerError } from '../../lib/server'
import { sendAsk } from '../../services/chat'
import { Lines } from '../../components/Skeleton'
import { TabError } from '../../components/TabError'
import { OfflineNotice } from '../../components/OfflineNotice'
import { checkOnline, useIsOnline } from '../../lib/online'
import { Button, CappedText, Eyebrow, LambView, Muted } from '../../components/ui'
import { colors, radii, spacing, typography } from '../../theme/tokens'

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
const FLUSH_MS = 40
const WELCOME_LAMB = 120
const DOUBLE_TAP_MS = 500

export default function Chat() {
  const router = useRouter()
  const qc = useQueryClient()
  const insets = useSafeAreaInsets()
  const params = useLocalSearchParams<{ id?: string }>()
  // Keyboard progress 0 (closed) to 1 (open): the welcome lamb shrinks away so it never crowds the input.
  const { progress, height } = useReanimatedKeyboardAnimation()
  const lambSlot = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [WELCOME_LAMB, 0]),
    opacity: interpolate(progress.value, [0, 0.6], [1, 0]),
  }))

  // Everything ends where the keyboard begins, frame by frame; over it the bar needs no room for the home indicator.
  const spare = Math.max(insets.bottom - spacing.sm, 0)
  const aboveKeyboard = useAnimatedStyle(() => ({
    paddingBottom: Math.max(-height.value - spare * progress.value, 0),
  }))

  const [conversationId, setConversationId] = useState<string | undefined>(params.id || undefined)
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const online = useIsOnline()
  const { userId } = useAuthContext()
  const allowed = useChatAllowed(userId)
  const leave = useLeave()
  // The card over an old chat, which can be read without it.
  const [asking, setAsking] = useState(false)
  // A double tap on a button of the card: the second one neither sends the feeling that appears there nor goes back twice.
  const allowedAt = useRef(0)
  const left = useRef(false)
  const allow = () => {
    allowedAt.current = Date.now()
    allowChat(userId, true)
    setAsking(false)
  }
  const notNow = () => {
    if (!empty) return setAsking(false)
    if (!left.current) leave()
    left.current = true
  }
  // Which conversation `messages` was loaded for, so a fetch never clobbers a live chat.
  const loadedFor = useRef<string | undefined>(undefined)

  // Opening a chat from history (or starting fresh).
  useEffect(() => {
    const id = params.id || undefined
    setConversationId(id)
    setMessages([])
    setAsking(false)
    loadedFor.current = undefined
  }, [params.id])

  const history = useConversationMessages(conversationId)
  useEffect(() => {
    if (!conversationId || !history.data || loadedFor.current === conversationId) return
    loadedFor.current = conversationId
    setMessages(history.data.map((m) => ({ ...m, citations: m.citations ?? [] })))
  }, [conversationId, history.data])

  const newChat = () => {
    if (busy) return
    if (params.id) router.setParams({ id: '' })
    setConversationId(undefined)
    setMessages([])
    loadedFor.current = undefined
  }

  const patch = (id: string, fn: (m: UiMessage) => UiMessage) =>
    setMessages((list) => list.map((m) => (m.id === id ? fn(m) : m)))

  const send = useCallback(
    async (raw: string, mood?: MoodId, retryOf?: { userId: string; assistantId: string }) => {
      const message = raw.trim()
      // the one way out of the phone: asked for here, whatever the screen shows
      if (!message || busy || !online || !chatAllowed(userId)) return
      setBusy(true)
      const requestId = newId()
      const messageId = retryOf?.userId ?? `u-${requestId}`
      const assistantId = `a-${requestId}`

      setMessages((list) => {
        const base = retryOf ? list.filter((m) => m.id !== retryOf.assistantId) : list
        const userMsg: UiMessage = {
          id: messageId,
          role: 'user',
          content: message,
          citations: [],
          crisis: false,
          live: true,
        }
        return [
          ...(retryOf ? base : [...base, userMsg]),
          {
            id: assistantId,
            role: 'assistant',
            content: '',
            citations: [],
            crisis: false,
            streaming: true,
            live: true,
          },
        ]
      })

      // Batch network chunks; StreamingText paces the on-screen reveal itself.
      let buffer = ''
      let timer: ReturnType<typeof setTimeout> | null = null
      const flush = () => {
        timer = null
        const chunk = buffer
        buffer = ''
        if (chunk) patch(assistantId, (m) => ({ ...m, content: m.content + chunk }))
      }

      try {
        const res = await sendAsk(
          { requestId, conversationId, message, mood },
          {
            // The server has saved the message; keep the conversation even if the answer fails.
            onStart: (s) => {
              loadedFor.current = s.conversationId
              setConversationId(s.conversationId)
            },
            onDelta: (d) => {
              buffer += d
              if (!timer) timer = setTimeout(flush, FLUSH_MS)
            },
          },
        )
        if (timer) clearTimeout(timer)
        loadedFor.current = res.conversationId
        setConversationId(res.conversationId)
        // Ids stay the local ones: changing a key would remount the text and restart its animation.
        patch(assistantId, (m) => ({
          ...m,
          content: res.text,
          citations: res.citations,
          crisis: res.crisis,
          streaming: false,
        }))
        qc.invalidateQueries({ queryKey: qk.conversations })
        qc.invalidateQueries({ queryKey: qk.messages(res.conversationId) })
      } catch (err) {
        if (timer) clearTimeout(timer)
        // The server knows of no subscription: ended, or bought a moment ago. The store says which; the retry button stays.
        if (err instanceof ServerError && err.code === 'paywall') void refreshPro()
        patch(assistantId, (m) => ({
          ...m,
          streaming: false,
          content: m.content + buffer,
          error: err instanceof Error ? err.message : 'Something went wrong.',
          retry: { message, mood, userId: messageId, assistantId },
        }))
      } finally {
        setBusy(false)
      }
    },
    [busy, online, conversationId, qc, userId],
  )

  const submit = () => {
    const t = text
    setText('')
    send(t)
  }

  const pickMood = (m: Mood) => {
    if (Date.now() - allowedAt.current > DOUBLE_TAP_MS) send(m.message, m.id)
  }

  const openPassage = (p: { bookId: string; chapter: number; verseStart: number }) =>
    router.navigate({
      pathname: '/reader',
      params: { book: p.bookId, chapter: String(p.chapter), verse: String(p.verseStart) },
    })

  // ------------------------------------------------------------ follow the stream
  // Normal (non-inverted) list: while pinned to the bottom, each new line glides
  // into view with an animated scroll instead of shoving the content up a line.
  // Dragging up unpins (so we never fight the reader); the arrow button re-pins.
  const listRef = useRef<FlatList<UiMessage>>(null)
  const pinned = useRef(true)
  const dragging = useRef(false)
  const firstLayout = useRef(true)
  const [showJump, setShowJump] = useState(false)

  const followIfPinned = () => {
    if (!pinned.current) return
    // First paint of a reopened chat: jump straight to the end, no animation.
    listRef.current?.scrollToEnd({ animated: !firstLayout.current })
    firstLayout.current = false
  }

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!dragging.current) return // only the reader's own scrolling changes pinning
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    const fromBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height)
    pinned.current = fromBottom < 60
    setShowJump(!pinned.current)
  }

  // A flick that coasts back to the bottom re-pins (never unpins: programmatic
  // follow-scrolls also end here, possibly while the content is still growing).
  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    if (contentSize.height - (contentOffset.y + layoutMeasurement.height) < 60) {
      pinned.current = true
      setShowJump(false)
    }
  }

  const jumpToBottom = () => {
    pinned.current = true
    setShowJump(false)
    listRef.current?.scrollToEnd({ animated: true })
  }

  // Sending always brings you back to the latest message.
  useEffect(() => {
    if (busy) jumpToBottom()
  }, [busy])

  // A different conversation starts with a fresh, unanimated jump to its end.
  useEffect(() => {
    firstLayout.current = true
    pinned.current = true
    setShowJump(false)
  }, [params.id])

  const loadingHistory = !!conversationId && history.isPending && messages.length === 0
  const lost = !!conversationId && history.isError && !history.data && messages.length === 0
  const empty = !conversationId && messages.length === 0
  const card = !allowed && (empty || asking)
  const lamb = (
    <Animated.View style={[styles.lamb, lambSlot]}>
      <LambView view="front" look="default" size={WELCOME_LAMB} mood="curious" />
    </Animated.View>
  )

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.headerIcons}>
              <Pressable hitSlop={8} onPress={newChat} accessibilityLabel="New chat">
                <Ionicons name="create-outline" size={23} color={colors.Gold} />
              </Pressable>
              <Pressable
                hitSlop={8}
                onPress={() => router.navigate('/chat-history')}
                accessibilityLabel="Chat history"
              >
                <Ionicons name="time-outline" size={24} color={colors.Gold} />
              </Pressable>
            </View>
          ),
        }}
      />

      <Animated.View style={[{ flex: 1 }, aboveKeyboard]}>
        {card ? (
          <AiCard sheep={lamb} onAllow={allow} onLeave={notNow} />
        ) : loadingHistory ? (
          <View style={styles.historySkeleton}>
            <Lines count={3} />
            <Lines count={4} />
          </View>
        ) : lost ? (
          <TabError onRetry={() => void history.refetch()} />
        ) : empty ? (
          // scrolls when a keyboard and large text leave too little room: the input below never moves out of sight
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            <View style={styles.welcome}>
              {lamb}
              <Eyebrow>Scripture for today</Eyebrow>
              <Text style={styles.hero}>How are you feeling?</Text>
              <Muted>
                Tap a feeling or write what&apos;s on your heart. Every answer comes from the Bible.
              </Muted>
            </View>
            <View style={styles.chips}>
              {MOODS.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => pickMood(m)}
                  style={({ pressed }) => [styles.chip, pressed && { opacity: 0.6 }]}
                  accessibilityRole="button"
                >
                  <Text style={styles.chipText}>{m.label}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(m) => m.id}
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              scrollEventThrottle={16}
              onScrollBeginDrag={() => (dragging.current = true)}
              onScroll={onScroll}
              onScrollEndDrag={() => (dragging.current = false)}
              onMomentumScrollEnd={onMomentumEnd}
              onContentSizeChange={followIfPinned}
              onLayout={() => pinned.current && listRef.current?.scrollToEnd({ animated: false })}
              renderItem={({ item, index }) => (
                <ChatBubble
                  message={item}
                  onOpenPassage={openPassage}
                  // Only the last message can be retried: an older retry would re-append out of order.
                  onRetry={
                    allowed && item.retry && index === messages.length - 1
                      ? () => send(item.retry!.message, item.retry!.mood, item.retry)
                      : undefined
                  }
                />
              )}
            />
            {showJump ? (
              <Pressable
                style={styles.jump}
                onPress={jumpToBottom}
                accessibilityLabel="Scroll to latest"
              >
                <Ionicons name="arrow-down" size={18} color={colors.Ink} />
              </Pressable>
            ) : null}
          </View>
        )}

        <OfflineNotice
          message="You're offline. Chat needs a connection."
          onRetry={() => void checkOnline()}
        />
        {card ? null : allowed ? (
          <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
            <View style={styles.inputRow}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Message"
                placeholderTextColor={colors.muted}
                style={styles.input}
                multiline
                maxLength={2000}
              />
              <Pressable
                onPress={submit}
                disabled={busy || !online || !text.trim()}
                style={({ pressed }) => [
                  styles.send,
                  (busy || !online || !text.trim()) && styles.sendDisabled,
                  pressed && { opacity: 0.6 },
                ]}
                accessibilityLabel="Send"
              >
                <Ionicons name="arrow-up" size={20} color={colors.surface} />
              </Pressable>
            </View>
            <CappedText style={styles.byAi}>Written by AI. Check the verses.</CappedText>
          </View>
        ) : (
          <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
            <Button label={AI_TITLE} variant="ghost" onPress={() => setAsking(true)} />
            <CappedText style={styles.byAi}>Written by AI. Check the verses.</CappedText>
          </View>
        )}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  list: { paddingVertical: spacing.md, gap: spacing.sm },
  historySkeleton: { flex: 1, padding: spacing.lg, gap: spacing.xl },
  welcome: { flexGrow: 1, justifyContent: 'flex-end', padding: spacing.lg, gap: spacing.xs },
  lamb: { overflow: 'hidden', alignItems: 'center' },
  hero: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.title,
    color: colors.Ink,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  chip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipText: { fontFamily: typography.fontFamily.body, fontSize: 15, color: colors.Ink },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  byAi: {
    fontFamily: typography.fontFamily.body,
    fontSize: typography.fontSize.caption,
    color: colors.muted,
    textAlign: 'center',
  },
  inputBar: {
    gap: spacing.xxs,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.paper,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 130,
    paddingHorizontal: spacing.md,
    paddingTop: 11,
    paddingBottom: 11,
    borderRadius: 21,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    fontFamily: typography.fontFamily.body,
    fontSize: typography.fontSize.bodySmall,
    color: colors.Ink,
  },
  send: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.Gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
  jump: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: spacing.sm,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
})
