import { useRef, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Redirect } from 'expo-router'
import { palettes, space, ThemeProvider, useTheme, type PaletteName } from '../theme'
import {
  AppText,
  Card,
  CelebrationScaffold,
  ChunkyButton,
  EmptyState,
  LambView,
  PastureView,
  Pill,
  ProgressBar,
  ScreenScaffold,
  SeedIcon,
  Sheet,
  SpeechBubble,
  StatTile,
  StreakWeek,
  type DayState,
  type LambHandle,
} from '../components/ui'
import { SheepPfp } from '../components/SheepPfp'
import { useDesignScale } from '../hooks/use-design-scale'
import {
  DEFAULT_LOOK,
  GLASSES,
  HATS,
  NECKS,
  RINGS,
  SKINS,
  WOOLS,
  type SheepLook,
} from '../lib/sheepLook'

const WEEK: DayState[] = ['done', 'done', 'done', 'done', 'today', 'future', 'future']

/** Every wool, each with something on, and the same sheep twice. */
const LOOKS: SheepLook[] = [
  DEFAULT_LOOK,
  ...WOOLS.map((w, i) => ({
    ...DEFAULT_LOOK,
    wool: w.id,
    skin: SKINS[i % SKINS.length].id,
    ring: RINGS[i % RINGS.length].id,
    hat: HATS[i % HATS.length],
    glasses: GLASSES[(i + 1) % GLASSES.length],
    neck: NECKS[(i + 2) % NECKS.length],
    lashes: i % 2 === 1,
  })),
]

/** The avatars at the sizes Circle and Study draw them. Hide and show them to see one come back. */
function Pfps() {
  const u = useDesignScale()
  const [on, setOn] = useState(true)
  return (
    <Section title="Avatars (Circle 36, Study 26, wall 17)">
      {[36, 26, 17].map((size) => (
        <View key={size} style={[styles.row, styles.wrap, { minHeight: size * u }]}>
          {on && LOOKS.map((look, i) => <SheepPfp key={i} look={look} size={size * u} />)}
        </View>
      ))}
      <ChunkyButton
        label={on ? 'Hide avatars' : 'Show avatars'}
        variant="secondary"
        onPress={() => setOn(!on)}
      />
    </Section>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="label" color="textSecondary">
        {title}
      </AppText>
      {children}
    </View>
  )
}

function Gallery({ onCelebrate }: { onCelebrate: () => void }) {
  const theme = useTheme()
  const pet = useRef<LambHandle>(null)
  return (
    <>
      <Pfps />
      <Section title="Buttons">
        <ChunkyButton label="Check in" onPress={onCelebrate} />
        <ChunkyButton label="Not now" variant="secondary" />
        <ChunkyButton label="Claim seeds" variant="reward" />
        <ChunkyButton label="Disabled" disabled />
        <ChunkyButton label="Loading" loading />
      </Section>
      <Section title="Pills">
        <View style={styles.row}>
          <Pill kind="streak" value={5} />
          <Pill kind="seed" value={120} />
          <Pill kind="friends" value="3/4" />
        </View>
      </Section>
      <Section title="Stat tiles">
        <View style={styles.row}>
          <StatTile kind="seed" label="Seeds" value="+12" icon={<SeedIcon size={22} />} />
          <StatTile kind="streak" label="Streak" value={5} />
          <StatTile kind="friends" label="Friends" value="3/4" />
        </View>
      </Section>
      <Section title="Card + progress + type">
        <Card>
          <AppText variant="label" color="textSecondary">
            Today&apos;s reading
          </AppText>
          <AppText variant="headline">John 3:1–21</AppText>
          <AppText variant="callout" color="textSecondary">
            3 of 4 friends have checked in
          </AppText>
          <ProgressBar value={0.75} label="3 of 4 friends checked in" />
        </Card>
        <AppText variant="scripture">
          For God so loved the world, that he gave his only begotten Son.
        </AppText>
      </Section>
      <Section title="Streak week + speech bubble">
        <StreakWeek days={WEEK} />
        <SpeechBubble>Tomorrow makes 5!</SpeechBubble>
      </Section>
      <Section title="Characters (placeholders)">
        <View style={styles.row}>
          <Pressable onPress={() => pet.current?.pet()} accessibilityLabel="Pet the lamb">
            <LambView view="front" look="default" petRef={pet} size={120} />
          </Pressable>
          <LambView view="side" look="default" size={72} />
          <LambView view="side" look="default" walking size={72} />
        </View>
        <View style={{ backgroundColor: theme.bg }}>
          <PastureView lambCount={7} />
        </View>
      </Section>
      <Section title="Empty state + sheet">
        <EmptyState
          headline="No prayer requests"
          body="Share what's on your heart."
          cta={{ label: 'Add request', onPress: () => undefined }}
        />
        <Sheet>
          <AppText variant="title">Meet your first lamb</AppText>
          <ChunkyButton label="Continue" />
        </Sheet>
      </Section>
    </>
  )
}

/** Dev-only kit gallery: every component and state, a palette switcher, and a mock "Check-in complete". */
export default function Design() {
  const [name, setName] = useState<PaletteName>('goldenHour')
  const [celebrating, setCelebrating] = useState(false)
  if (!__DEV__) return <Redirect href="/" />
  return (
    <ThemeProvider palette={name}>
      {celebrating ? (
        <CelebrationScaffold
          lamb={<LambView view="front" look="default" />}
          eyebrow="Day 5 of 7"
          headline="Faithful today!"
          body="John 3:1–21"
          tiles={[
            { kind: 'streak', label: 'Streak', value: 5 },
            { kind: 'friends', label: 'Friends', value: '3/4' },
            { kind: 'seed', label: 'Seeds', value: '+12', icon: <SeedIcon size={22} /> },
          ]}
          primary={{ label: 'Continue', onPress: () => setCelebrating(false) }}
        />
      ) : (
        <ScreenScaffold title="Design kit">
          <View style={styles.row}>
            {(Object.keys(palettes) as PaletteName[]).map((n) => (
              <ChunkyButton
                key={n}
                label={n}
                variant={n === name ? 'primary' : 'secondary'}
                onPress={() => setName(n)}
                style={styles.flex}
              />
            ))}
          </View>
          <Gallery onCelebrate={() => setCelebrating(true)} />
        </ScreenScaffold>
      )}
    </ThemeProvider>
  )
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1 },
})
