import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import ColorPalette from '../colors';
import { ImageIcon } from './icons';

/** A softly pulsing surface that stands in for a picture being drawn. */
export default function ImagePlaceholder() {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [pulse]);

  const style = useAnimatedStyle(() => ({ opacity: 0.45 + pulse.value * 0.55 }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.placeholder, style]}>
      <ImageIcon color={ColorPalette.textMuted} size={32} strokeWidth={1.5} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ColorPalette.surfacePressed,
  },
});
