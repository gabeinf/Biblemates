import { Image, View, useWindowDimensions } from 'react-native'
import { useDesignScale } from '../hooks/use-design-scale'
import { Headline, PAD, useVScale } from './onboarding/Screen'
import { Txt } from './quests/parts'
import { LambView } from './ui/LambView'

// Captured with the app's screenshot tests and fictional circle members.
const previews = [
  {
    title: 'Pasture',
    art: require('../../assets/previews/pasture.png'),
    alt: 'A restored farmhouse and crops ready to harvest at sunset.',
    color: '#608641',
  },
  {
    title: 'Lesson',
    art: require('../../assets/previews/lesson.png'),
    alt: 'Choosing “He restoreth my soul” in a guided Psalm 23 lesson.',
    color: '#935916',
  },
  {
    title: 'Circle',
    art: require('../../assets/previews/circle.png'),
    alt: 'Six customized sheep around a campfire, matching portraits and a prayer for Rachel.',
    color: '#674787',
  },
] as const

export function WelcomeScenes() {
  const u = useDesignScale()
  const v = useVScale()
  const { width, height } = useWindowDimensions()
  const gap = 6 * u
  const cardWidth = Math.floor(Math.min((width - 2 * PAD * u - 2 * gap) / 3, height * 0.16))
  const inset = 2.5 * u
  const imageWidth = cardWidth - 2 * inset
  // Bundled PNGs supply intrinsic dimensions. Override both axes on native.
  const imageHeight = Math.round((imageWidth * 844) / 390)
  return (
    <>
      <View pointerEvents="none" style={{ alignItems: 'center', gap: 4 * u }}>
        <LambView view="front" mood="happy" size={86 * u * v} />
        <Headline
          title="Grow in faith together"
          sub="Tend your pasture, explore Scripture and pray for friends."
        />
      </View>
      <View
        testID="preview-row"
        style={{
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'center',
          gap,
          paddingTop: 12 * u,
        }}
      >
        {previews.map(({ title, art, alt, color }, i) => (
          <View
            key={title}
            testID={'card-' + title}
            style={{
              width: cardWidth,
              alignItems: 'center',
              gap: 9 * u,
              transform: [{ translateY: i === 1 ? -8 * u : 0 }],
            }}
          >
            <View
              style={{
                width: cardWidth,
                height: imageHeight + 2 * inset,
                backgroundColor: '#fff',
                borderRadius: 13 * u,
                padding: inset,
                boxShadow: '0 4px 0 #e6d9bc, 0 7px 12px #57371415',
              }}
            >
              <Image
                testID={'shot-' + title}
                source={art}
                accessible
                accessibilityLabel={alt}
                fadeDuration={0}
                resizeMode="contain"
                style={{ width: imageWidth, height: imageHeight, borderRadius: 11 * u }}
              />
            </View>
            <Txt size={12} weight={700} color={color}>
              {title}
            </Txt>
          </View>
        ))}
      </View>
    </>
  )
}
