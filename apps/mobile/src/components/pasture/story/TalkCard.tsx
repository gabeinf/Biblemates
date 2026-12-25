/** A talk: the line, then the verse. 3 energy when it closes. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useFonts } from 'expo-font'
import { Rubik_600SemiBold_Italic } from '@expo-google-fonts/rubik/600SemiBold_Italic'
import { PA } from '@biblemates/pasture'
import { DEFAULT_LOOK } from '../../../lib/sheepLook'
import { storyColors as c, storyIcons, talkHeader, VERSE_FONT } from '../../../theme/pasture/story'
import { rubik } from '../../../theme/pasture/stage'
import { LambView } from '../../ui/LambView'
import { ArtImage } from '../parts/ArtImage'
import { ArtView } from '../parts/ArtView'
import { BigButton } from '../parts/BigButton'
import { OutlinedTitle } from '../parts/OutlinedTitle'
import { useStage } from '../stage'
import { endScene, run, type SceneState } from '../store'
import { Typed } from './Typed'

type Talk = Extract<SceneState, { k: 'talk' }>
type Folk = { n: string; k: string; w: string; c?: string; role: string }

const GUARD_MS = 260
const OUT_MS = 240
const ENERGY = 3
const IN = {
  duration: 420,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
}

export function TalkCard({ talk }: { talk: Talk }) {
  return <Card key={talk.who} talk={talk} />
}

function Card({ talk }: { talk: Talk }) {
  const { u } = useStage()
  const still = useReducedMotion()
  useFonts({ Rubik_600SemiBold_Italic })
  const folk = (PA.FOLK as Folk[]).find((x) => x.n === talk.who)!
  // a hen goes by her own name, in her own color
  const f = talk.name ? { ...folk, n: talk.name, c: talk.color } : folk
  const sheep = /^s/.test(f.k)
  const [full, setFull] = useState(false)
  const [verse, setVerse] = useState(false)
  const since = useRef(0)
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined)
  const up = useSharedValue(0)
  const out = useSharedValue(0)

  useEffect(() => {
    since.current = performance.now()
    return () => clearTimeout(closing.current)
  }, [])
  useEffect(() => {
    up.value = withTiming(1, IN)
  }, [up])
  useEffect(() => {
    if (Platform.OS === 'ios')
      AccessibilityInfo.announceForAccessibility(
        verse ? `${talk.verse} ${talk.ref}, KJV` : `${f.n}: ${talk.line}`,
      )
  }, [verse, talk, f.n])

  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: (416 * (1 - up.value) + 250 * out.value) * u }],
  }))
  const fade = useAnimatedStyle(() => ({ opacity: 1 - out.value }))
  const done = useCallback(() => setFull(true), [])

  const early = () => performance.now() - since.current < GUARD_MS || closing.current !== undefined
  const close = () => {
    if (early()) return
    out.value = withTiming(1, { duration: OUT_MS, reduceMotion: ReduceMotion.System })
    closing.current = setTimeout(
      () => {
        run((g) => g.gain(ENERGY))
        endScene()
      },
      still ? 0 : OUT_MS,
    )
  }
  /** `on`: the button. `inside`: the card, where a tap after the verse does nothing. */
  const tap = (from: 'on' | 'inside' | 'outside') => {
    if (early()) return
    if (!verse) {
      if (!full && from !== 'on') return setFull(true)
      setFull(true)
      setVerse(true)
      since.current = performance.now()
    } else if (from !== 'inside') close()
  }

  const art = f.c ? PA.henP(f.c, { cls: 'talk' }) : sheep ? '' : PA.portrait[f.k]({ cls: 'talk' })
  const kind = sheep ? 'sheep' : f.k
  const asleep = talk.role === 'Half asleep'
  return (
    <Animated.View
      testID="talk"
      accessibilityViewIsModal
      accessibilityLabel={f.n}
      style={[StyleSheet.absoluteFill, fade]}
    >
      <Pressable
        testID="talk-outside"
        accessible={false}
        focusable={false}
        onPress={() => tap('outside')}
        style={[StyleSheet.absoluteFill, { backgroundColor: c.talkDim }]}
      />
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 416 * u,
            borderTopLeftRadius: 26 * u,
            borderTopRightRadius: 26 * u,
            overflow: 'hidden',
            backgroundColor: c.talkPaper,
          },
          slide,
        ]}
      >
        <Pressable
          testID="talk-card"
          accessible={false}
          focusable={false}
          onPress={() => tap('inside')}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
          <ArtImage svg={talkHeader(kind)} />
        </View>
        <View
          pointerEvents="none"
          style={{ position: 'absolute', right: sheep ? 6 * u : -2 * u, top: (sheep ? 8 : 28) * u }}
        >
          {sheep ? (
            <LambView
              view="front"
              size={162 * u}
              look={DEFAULT_LOOK}
              mood={verse ? 'encouraging' : asleep ? 'sleepy' : 'happy'}
            />
          ) : (
            <ArtView
              svg={art}
              clip={`portrait/${kind}/${verse ? 'happy' : full ? 'idle' : 'talk'}`}
              width={168}
              height={168}
              label={f.n}
            />
          )}
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: 16 * u, top: 44 * u }}>
          <OutlinedTitle size={f.n.length > 7 ? 25 : 28}>{f.n.toUpperCase()}</OutlinedTitle>
          <Text
            maxFontSizeMultiplier={1.2}
            style={{
              width: 120 * u,
              marginTop: 1 * u,
              marginLeft: 1 * u,
              fontFamily: rubik[600],
              fontSize: 12 * u,
              lineHeight: 16 * u,
              color: c.white,
              textShadowColor: c.textShadow,
              textShadowRadius: 3 * u,
              textShadowOffset: { width: 0, height: u },
            }}
          >
            {talk.role ?? f.role}
          </Text>
        </View>
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 148 * u,
            bottom: 0,
            borderTopLeftRadius: 24 * u,
            borderTopRightRadius: 24 * u,
            backgroundColor: c.talkPaper,
          }}
        >
          <Pressable
            accessible={false}
            focusable={false}
            onPress={() => tap('inside')}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={{ paddingTop: 20 * u, paddingHorizontal: 18 * u, minHeight: 84 * u }}
          >
            <Typed
              text={talk.line}
              ms={28}
              full={full}
              onDone={done}
              style={{
                fontFamily: rubik[600],
                fontSize: 14 * u,
                lineHeight: 20 * u,
                color: c.ink,
              }}
            />
          </View>
          {verse && (
            <Animated.View
              entering={FadeIn.duration(300)}
              pointerEvents="none"
              accessible
              accessibilityLabel={`${talk.verse} ${talk.ref}, KJV`}
              style={{
                marginHorizontal: 14 * u,
                paddingVertical: 11 * u,
                paddingRight: 14 * u,
                paddingLeft: 18 * u,
                borderRadius: 15 * u,
                backgroundColor: c.white,
                boxShadow: `0 ${3 * u}px 0 ${c.verseEdge}`,
              }}
            >
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 12 * u,
                  bottom: 12 * u,
                  width: 4 * u,
                  borderTopRightRadius: 4 * u,
                  borderBottomRightRadius: 4 * u,
                  backgroundColor: c.name,
                }}
              />
              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  fontFamily: VERSE_FONT,
                  fontSize: 13 * u,
                  lineHeight: 18 * u,
                  color: c.ink,
                }}
              >
                {`“${talk.verse}”`}
              </Text>
              <Text
                maxFontSizeMultiplier={1.2}
                style={{
                  marginTop: 4 * u,
                  fontFamily: rubik[700],
                  fontSize: 10 * u,
                  color: c.name,
                }}
              >
                {`${talk.ref}, KJV`}
              </Text>
            </Animated.View>
          )}
          <BigButton
            label={!verse ? 'Go on' : f.w === 'dk' ? 'Well said' : 'Amen'}
            onPress={() => tap('on')}
            style={{ position: 'absolute', left: 14 * u, right: 14 * u, bottom: 26 * u }}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={close}
          hitSlop={10 * u}
          style={{
            position: 'absolute',
            right: 12 * u,
            top: 14 * u,
            width: 28 * u,
            height: 28 * u,
            borderRadius: 14 * u,
            backgroundColor: c.white,
            boxShadow: `0 ${2 * u}px 0 ${c.closeEdge}`,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArtImage svg={storyIcons.close} />
        </Pressable>
      </Animated.View>
    </Animated.View>
  )
}
