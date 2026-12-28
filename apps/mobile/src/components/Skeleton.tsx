/**
 * Placeholder layouts shown while data loads. Each screen skeleton mirrors the
 * real screen's structure so content swaps in without the page jumping.
 */
import { createContext, useContext, useEffect, useRef, type PropsWithChildren } from 'react';
import { Animated, ScrollView, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing } from '../theme/tokens';

const PulseContext = createContext<Animated.Value | null>(null);

/** One shared animation so every bone on screen pulses in sync. */
function Pulse({ children }: PropsWithChildren) {
  const parent = useContext(PulseContext);
  const value = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (parent) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [parent, value]);
  if (parent) return <>{children}</>;
  return <PulseContext.Provider value={value}>{children}</PulseContext.Provider>;
}

type BoneProps = { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> };

export function Bone({ width = '100%', height = 14, radius = radii.xs, style }: BoneProps) {
  const opacity = useContext(PulseContext) ?? 1;
  return <Animated.View testID="bone" style={[{ width, height, borderRadius: radius, backgroundColor: colors.Mat, opacity }, style]} />;
}

export function Lines({ count = 3, height = 12, last = '60%' }: { count?: number; height?: number; last?: DimensionValue }) {
  return (
    <View style={{ gap: spacing.xs }}>
      {Array.from({ length: count }, (_, i) => (
        <Bone key={i} height={height} width={i === count - 1 ? last : '100%'} />
      ))}
    </View>
  );
}

function SkeletonCard({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Avatar + two lines — used for activity, reflections, members. */
export function RowSkeleton({ count = 3, avatar = 32 }: { count?: number; avatar?: number }) {
  return (
    <Pulse>
      <View style={{ gap: spacing.md }}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={styles.row}>
            <Bone width={avatar} height={avatar} radius={avatar / 2} />
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Bone width="70%" height={13} />
              <Bone width="40%" height={10} />
            </View>
          </View>
        ))}
      </View>
    </Pulse>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing.lg, gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
});
