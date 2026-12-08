import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import ColorPalette from '../colors';

interface IconButtonProps {
  /** Read by screen readers; icon-only buttons have no visible label. */
  label: string;
  onPress: () => void;
  children: ReactNode;
  disabled?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
  /** Fade the button when disabled; off when its style already shows the state. */
  fadeWhenDisabled?: boolean;
}

/** A round, icon-only button that dims and shrinks slightly while pressed. */
export default function IconButton({
  label,
  onPress,
  children,
  disabled,
  size = 40,
  style,
  fadeWhenDisabled = true,
}: IconButtonProps) {
  // Pad the touch area up to 44pt, the iOS minimum.
  const slop = Math.max(0, (44 - size) / 2);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={slop}
      style={({ pressed }) => [
        styles.button,
        { width: size, height: size, borderRadius: size / 2 },
        style,
        pressed && styles.pressed,
        disabled && fadeWhenDisabled && styles.disabled,
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: ColorPalette.surfacePressed,
    transform: [{ scale: 0.94 }],
  },
  disabled: {
    opacity: 0.35,
  },
});
