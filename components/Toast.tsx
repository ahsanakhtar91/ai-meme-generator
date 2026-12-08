import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import ColorPalette, { Fonts, Radius } from '../colors';

/** A short confirmation floating above the composer, e.g. "Saved to Photos". */
export default function Toast({ message }: { message: string | null }) {
  return (
    <View style={styles.anchor} pointerEvents="none">
      {message && (
        <Animated.View
          key={message}
          entering={FadeInDown.duration(200)}
          exiting={FadeOutDown.duration(200)}
          style={styles.toast}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Text style={styles.text}>{message}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 8,
    alignItems: 'center',
  },
  toast: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    backgroundColor: ColorPalette.surfacePressed,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ColorPalette.borderStrong,
  },
  text: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: ColorPalette.textPrimary,
  },
});
