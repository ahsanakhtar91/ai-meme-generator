import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import ColorPalette, { Fonts } from '../colors';
import type { GenerationPhase } from '../hooks/useMemeGeneration';

export const GENERATION_LABEL: Record<GenerationPhase, string> = {
  caption: 'Writing the caption…',
  image: 'Drawing the picture…',
};

function Dot({ index }: { index: number }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      index * 160,
      withRepeat(
        withSequence(withTiming(1, { duration: 380 }), withTiming(0, { duration: 380 })),
        -1
      )
    );
    return () => cancelAnimation(progress);
  }, [index, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.3 + progress.value * 0.7,
    transform: [{ translateY: -2.5 * progress.value }],
  }));

  return <Animated.View style={[styles.dot, style]} />;
}

export default function GenerationIndicator({ label }: { label: string }) {
  return (
    <View style={styles.row} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={styles.dots}>
        <Dot index={0} />
        <Dot index={1} />
        <Dot index={2} />
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dots: {
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: ColorPalette.accent,
  },
  label: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: ColorPalette.textSecondary,
  },
});
