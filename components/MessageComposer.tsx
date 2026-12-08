import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ColorPalette, { Fonts, Radius } from '../colors';
import type { GenerationPhase } from './GeneratedMemeCard';
import IconButton from './IconButton';
import { ArrowUpIcon, StopIcon } from './icons';

interface MessageComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
  /** What the AI is doing; null when idle. */
  phase: GenerationPhase | null;
  /** True when the models are not loaded yet. */
  disabled: boolean;
  placeholder: string;
}

function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

const BUTTON_SIZE = 34;

export default function MessageComposer({
  value,
  onChangeText,
  onSend,
  onStop,
  phase,
  disabled,
  placeholder,
}: MessageComposerProps) {
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const [focused, setFocused] = useState(false);
  const canSend = !disabled && !phase && value.trim().length > 0;

  let button;
  if (phase === 'caption') {
    button = (
      <IconButton label="Stop" onPress={onStop} size={BUTTON_SIZE} style={styles.stopButton}>
        <StopIcon color={ColorPalette.textPrimary} size={16} />
      </IconButton>
    );
  } else if (phase === 'image') {
    // A picture is a single model pass: it can't be stopped halfway.
    button = (
      <View style={[styles.sendButton, styles.sendButtonIdle]} accessibilityLabel="Drawing the picture">
        <ActivityIndicator size="small" color={ColorPalette.accent} />
      </View>
    );
  } else {
    button = (
      <IconButton
        label="Send"
        onPress={onSend}
        disabled={!canSend}
        fadeWhenDisabled={false}
        size={BUTTON_SIZE}
        style={canSend ? styles.sendButtonActive : styles.sendButtonIdle}
      >
        <ArrowUpIcon color={canSend ? ColorPalette.onAccent : ColorPalette.textSecondary} size={18} strokeWidth={2.4} />
      </IconButton>
    );
  }

  return (
    <View
      style={[
        styles.bar,
        // Above the keyboard the home-indicator inset is not needed.
        { paddingBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 12) },
        // Android draws edge-to-edge: keep the field clear of the navigation bar.
        Platform.OS === 'android' && !keyboardVisible && { marginBottom: insets.bottom },
      ]}
    >
      <View style={[styles.field, focused && styles.fieldFocused]}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={ColorPalette.textSecondary}
          editable={!disabled}
          multiline
          maxLength={200}
          autoCorrect
          keyboardAppearance="dark"
          selectionColor={ColorPalette.accent}
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={() => canSend && onSend()}
          accessibilityLabel="Meme request"
        />
        <View style={styles.buttonSlot}>{button}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: ColorPalette.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ColorPalette.borderStrong,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    minHeight: 50,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    backgroundColor: ColorPalette.surfaceRaised,
    paddingLeft: 16,
    paddingRight: 6,
  },
  fieldFocused: {
    borderColor: ColorPalette.accent,
    backgroundColor: ColorPalette.surfacePressed,
  },
  input: {
    flex: 1,
    maxHeight: 132,
    fontFamily: Fonts.regular,
    fontSize: 16,
    lineHeight: 21,
    color: ColorPalette.textPrimary,
    // Explicit vertical padding: iOS multiline inputs otherwise add their own top inset.
    paddingTop: 14,
    paddingBottom: 13,
  },
  buttonSlot: {
    height: 48,
    justifyContent: 'center',
    marginLeft: 8,
  },
  sendButton: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonActive: {
    backgroundColor: ColorPalette.accent,
  },
  sendButtonIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  stopButton: {
    backgroundColor: ColorPalette.surfacePressed,
  },
});
