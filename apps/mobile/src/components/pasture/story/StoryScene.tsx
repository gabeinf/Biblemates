/** The opening story, chapters, seasons, new buildings, and the pages another slot hands over. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { PA, TW } from '@biblemates/pasture'
import { storyColors as c } from '../../../theme/pasture/story'
import { rubik } from '../../../theme/pasture/stage'
import { haptic } from '../../ui/haptics'
import { ArtImage } from '../parts/ArtImage'
import { ArtView } from '../parts/ArtView'
import { BigButton } from '../parts/BigButton'
import { useStage } from '../stage'
import { endScene, farm, glide, run, say, ui, type Beat, type SceneState } from '../store'
import { builtPages, chapterPages, INTRO, seasonPages, type Cap, type Page } from './pages'
import { Typed } from './Typed'

export type StoryState = Extract<
  SceneState,
  { k: 'intro' | 'chapter' | 'season' | 'built' | 'story' }
>

/** A stray tap just after a page turns does nothing; a milestone waits longer. */
const GUARD_MS = 220
const RAY_GUARD_MS = 1100

const ids = new WeakMap<StoryState, number>()
let count = 0

export function StoryScene({ scene }: { scene: StoryState }) {
  if (!ids.has(scene)) ids.set(scene, ++count)
  // one story may follow another: each starts on its first page
  return <Story key={ids.get(scene)} scene={scene} />
}

function pagesOf(scene: StoryState): Page[] {
  if (scene.k === 'intro') return INTRO()
  if (scene.k === 'chapter') return chapterPages(farm(), scene.n)
  if (scene.k === 'season') return seasonPages(farm())
  if (scene.k === 'built') return builtPages(farm())
  return scene.beats
}

const coop = () => farm().st.bl.find((b) => b.k === farm().st.built && b.done)

function finish(scene: StoryState) {
  if (scene.k === 'intro') {
    run((f) => {
      f.st.intro = 1
      f.st.own.axe = 1
    })
    endScene()
    say('Tap Tools and take the axe. Then hold your finger on a dead tree.', 7000)
  } else if (scene.k === 'chapter') {
    run((f) => f.closeChapter())
    endScene()
    if (!ui().scene && scene.n > 2 && ui().place === 'farm')
      say('Something changed in town. Tap Town to see it.', 6000)
  } else if (scene.k === 'season') {
    run((f) => void (f.st.turned = null))
    endScene()
  } else if (scene.k === 'built') {
    const b = coop()
    run((f) => void (f.st.built = null))
    endScene()
    if (b) glide((b.c + 2) * TW - 150, 500)
  } else endScene()
}

function Story({ scene }: { scene: StoryState }) {
  const { u, top } = useStage()
  const [pages] = useState(() => pagesOf(scene))
  const [i, setI] = useState(0)
  const [full, setFull] = useState(false)
  const since = useRef(0)
  const over = useRef(false)

  useEffect(() => {
    if (scene.k === 'chapter') {
      // already there if the app was left halfway: no second helping of energy
      if (farm().st.ch !== scene.n) run((f) => f.openChapter(scene.n))
      haptic.success()
    } else if (scene.k === 'built') {
      const b = coop()
      if (b) glide((b.c + 2) * TW - 150, 700)
    }
  }, [scene])

  const page = pages[i]
  const last = i === pages.length - 1
  const cap = page && 'cap' in page ? page : null
  const beat = page && !cap ? (page as Beat) : null
  const ray = !!cap?.ray
  const button = !!(cap?.go || (beat && last))

  useEffect(() => {
    since.current = performance.now()
    if (!page) return finish(scene)
    // Android reads the live region by itself
    if (Platform.OS === 'ios')
      AccessibilityInfo.announceForAccessibility(
        'cap' in page
          ? [page.kicker, page.cap, page.small].filter(Boolean).join('. ')
          : `${page.name ?? 'Barnaby'}: ${page.t}`,
      )
  }, [page, scene])

  const turn = (to: number) => {
    // a second tap must not end the story twice
    if (over.current) return
    over.current = to >= pages.length
    setFull(false)
    setI(to)
  }
  const early = () => performance.now() - since.current < (ray ? RAY_GUARD_MS : GUARD_MS)
  const tap = () => {
    if (early() || ray) return
    if (beat && !full) return setFull(true)
    if (!last) turn(i + 1)
  }
  const press = () => !early() && turn(i + 1)
  const done = useCallback(() => setFull(true), [])

  if (!page) return null
  return (
    <Animated.View
      testID="story"
      entering={FadeIn.duration(500)}
      accessibilityViewIsModal
      accessibilityLiveRegion="polite"
      style={StyleSheet.absoluteFill}
    >
      <Pressable
        testID="story-tap"
        accessible={!ray && !last}
        focusable={!ray && !last}
        accessibilityRole="button"
        accessibilityLabel="Next"
        onPress={tap}
        style={StyleSheet.absoluteFill}
      >
        <LinearGradient
          colors={cap ? c.shadeDeep : c.shade}
          locations={cap ? [0, 0.34, 0.6, 0.88] : [0, 0.34, 0.48, 0.88]}
          style={StyleSheet.absoluteFill}
        />
      </Pressable>
      {ray && <Confetti />}
      {cap && <Card key={i} cap={cap} onGo={press} />}
      {beat && (
        <View
          key={i}
          pointerEvents="box-none"
          style={{ position: 'absolute', left: 14 * u, right: 14 * u, bottom: 36 * u }}
        >
          <Speaker beat={beat} full={full} />
          <View
            pointerEvents="box-none"
            style={{
              minHeight: 128 * u,
              borderRadius: 20 * u,
              backgroundColor: c.card,
              boxShadow: `0 ${5 * u}px 0 ${c.cardEdge}`,
              paddingTop: 20 * u,
              paddingHorizontal: 18 * u,
              paddingBottom: (button ? 74 : 40) * u,
            }}
          >
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 16 * u,
                top: -13 * u,
                height: 26 * u,
                paddingHorizontal: 13 * u,
                justifyContent: 'center',
                borderRadius: 99,
                backgroundColor: c.name,
              }}
            >
              <Words size={11.5} weight={700} color={c.white}>
                {beat.name ?? 'Barnaby'}
              </Words>
            </View>
            <View pointerEvents="none">
              <Typed
                text={beat.t}
                ms={30}
                full={full}
                onDone={done}
                style={{
                  fontFamily: rubik[600],
                  fontSize: (beat.ref ? 14 : 13.5) * u,
                  lineHeight: (beat.ref ? 20 : 19) * u,
                  color: c.ink,
                }}
              />
              {beat.ref && (
                <Words size={10} weight={700} color={c.name} style={{ marginTop: 5 * u }}>
                  {`${beat.ref}, KJV`}
                </Words>
              )}
              {beat.gifts && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6 * u,
                    marginTop: 9 * u,
                  }}
                >
                  {beat.gifts.art.map((svg, n) => (
                    <ArtImage key={n} svg={svg} />
                  ))}
                  {beat.gifts.text && (
                    <Words size={13} weight={800} color={c.ink}>
                      {beat.gifts.text}
                    </Words>
                  )}
                </View>
              )}
            </View>
            {button ? (
              <BigButton
                label={beat.go ?? 'Deal!'}
                onPress={press}
                style={{ position: 'absolute', left: 14 * u, right: 14 * u, bottom: 14 * u }}
              />
            ) : (
              <View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{ position: 'absolute', right: 16 * u, bottom: 13 * u }}
              >
                <Words size={10} weight={700} color={c.next}>
                  tap ▸
                </Words>
              </View>
            )}
          </View>
        </View>
      )}
      {!last && !ray && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip"
          onPress={() => !early() && turn(pages.length - 1)}
          hitSlop={10 * u}
          style={{
            position: 'absolute',
            right: 14 * u,
            top: (16 + top) * u,
            borderRadius: 99,
            backgroundColor: c.skip,
            paddingVertical: 7 * u,
            paddingHorizontal: 13 * u,
          }}
        >
          <Words size={10} weight={700} color={c.white}>
            Skip
          </Words>
        </Pressable>
      )}
    </Animated.View>
  )
}

function Words({
  size,
  weight = 600,
  color = c.white,
  line,
  style,
  children,
}: {
  size: number
  weight?: keyof typeof rubik
  color?: string
  line?: number
  style?: object
  children: string
}) {
  const { u } = useStage()
  return (
    <Text
      maxFontSizeMultiplier={1.2}
      style={[
        { fontFamily: rubik[weight], fontSize: size * u, color },
        line ? { lineHeight: line * u } : null,
        style,
      ]}
    >
      {children}
    </Text>
  )
}

/** Who is talking, above their words. */
function Speaker({ beat, full }: { beat: Beat; full: boolean }) {
  const { u } = useStage()
  const mood = beat.happy ? 'happy' : full ? 'idle' : 'talk'
  const own = !beat.art
  const svg = beat.art ?? PA.barnaby({ cls: beat.happy ? 'happy' : 'talk', night: 0 })
  const clip = own ? `portrait/dk/${mood}` : beat.clip
  return (
    <View pointerEvents="none" style={{ alignItems: 'center', marginBottom: 34 * u }}>
      <ArtView svg={svg} clip={clip} width={own ? 108 : 160} height={own ? 108 : 116} />
    </View>
  )
}

/** Words in the middle of the dark, or a milestone. */
function Card({ cap, onGo }: { cap: Cap; onGo: () => void }) {
  const { u } = useStage()
  const shadow = {
    textAlign: 'center',
    textShadowColor: c.textShadow,
    textShadowRadius: 8 * u,
    textShadowOffset: { width: 0, height: 2 * u },
  } as const
  const title = !!(cap.kicker || cap.icon)
  return (
    <Animated.View
      entering={FadeIn.duration(700)}
      pointerEvents="box-none"
      style={[
        StyleSheet.absoluteFill,
        { paddingHorizontal: 28 * u, alignItems: 'center', justifyContent: 'center' },
      ]}
    >
      <View pointerEvents="none" style={{ alignItems: 'center' }}>
        {cap.icon && <ArtImage svg={cap.icon} style={{ marginBottom: 8 * u }} />}
        {cap.kicker && (
          <Words size={12} weight={700} line={22} style={[shadow, { marginBottom: 8 * u }]}>
            {cap.kicker}
          </Words>
        )}
        <Words
          size={title ? (cap.icon ? 26 : 24) : 15}
          weight={title ? 800 : 600}
          line={title ? 30 : 22}
          style={shadow}
        >
          {cap.cap}
        </Words>
        {cap.small && (
          <Words size={10} weight={700} style={[shadow, { marginTop: 10 * u, opacity: 0.8 }]}>
            {cap.small}
          </Words>
        )}
        {cap.art && <ArtImage svg={cap.art} style={{ marginTop: 12 * u }} />}
        {cap.energy && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4 * u,
              marginTop: 16 * u,
              paddingVertical: 6 * u,
              paddingHorizontal: 12 * u,
              borderRadius: 99,
              backgroundColor: c.chip,
            }}
          >
            <ArtImage svg={PA.bolt(10)} />
            <Words size={11.5}>{cap.energy}</Words>
          </View>
        )}
        {!!cap.seeds?.length && (
          <View style={{ flexDirection: 'row', gap: 5 * u, marginTop: 12 * u }}>
            {cap.seeds.map((svg, n) => (
              <ArtImage key={n} svg={svg} />
            ))}
          </View>
        )}
        {cap.note && (
          <Words size={10} weight={700} style={[shadow, { marginTop: 5 * u, opacity: 0.8 }]}>
            {cap.note}
          </Words>
        )}
      </View>
      {cap.go && (
        <BigButton label={cap.go} onPress={onGo} style={{ width: 170 * u, marginTop: 26 * u }} />
      )}
    </Animated.View>
  )
}

function Confetti() {
  const still = useReducedMotion()
  const t = useSharedValue(0)
  useEffect(() => {
    t.value = withTiming(1, { duration: 1500 })
  }, [t])
  if (still) return null
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: '50%', top: '50%' }}
    >
      {Array.from({ length: 26 }, (_, n) => (
        <Piece
          key={n}
          t={t}
          color={c.confetti[n % 5]!}
          x={Math.cos(n * 2.4) * (70 + ((n * 37) % 80))}
          y={Math.sin(n * 2.4) * (90 + ((n * 53) % 120))}
        />
      ))}
    </View>
  )
}

function Piece({ t, x, y, color }: { t: { value: number }; x: number; y: number; color: string }) {
  const { u } = useStage()
  const style = useAnimatedStyle(() => {
    const k = 1 - (1 - t.value) ** 3
    return {
      opacity: t.value < 0.7 ? 1 : (1 - t.value) / 0.3,
      transform: [
        { translateX: x * u * k },
        { translateY: y * u * k },
        { rotate: `${400 * k}deg` },
      ],
    }
  })
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: 7 * u,
          height: 7 * u,
          borderRadius: 2 * u,
          backgroundColor: color,
        },
        style,
      ]}
    />
  )
}
