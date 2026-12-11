import { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ColorPalette, { Fonts, Radius } from '../colors';
import { useKeyboardVisible } from '../hooks/useKeyboardVisible';
import type { GenerationPhase } from '../hooks/useMemeGeneration';
import IconButton from './IconButton';
import { ArrowUpIcon, StopIcon } from './icons';

interface MessageComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
  /** Null when idle. */
  phase: GenerationPhase | null;
  /** The models aren't loaded yet. */
  disabled: boolean;
  placeholder: string;
}

const BUTTON_SIZE = 34;
const MAX_PROMPT_LENGTH = 200;

interface ComposerButtonProps {
  phase: GenerationPhase | null;
  canSend: boolean;
  onSend: () => void;
  onStop: () => void;
}

function ComposerButton({ phase, canSend, onSend, onStop }: ComposerButtonProps) {
  if (phase === 'caption') {
    return (
      <IconButton label="Stop" onPress={onStop} size={BUTTON_SIZE} style={styles.stopButton}>
        <StopIcon color={ColorPalette.textPrimary} size={16} />
      </IconButton>
    );
  }

  if (phase === 'image') {
    // The image model is a single forward pass, so there's nothing to stop.
    return (
      <View style={[styles.sendButton, styles.sendButtonIdle]} accessibilityLabel="Drawing the picture">
        <ActivityIndicator size="small" color={ColorPalette.accent} />
      </View>
    );
  }

  return (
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

  return (
    <View
      style={[
        styles.bar,
        // The home-indicator inset is irrelevant while the keyboard covers it.
        { paddingBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 12) },
        // Edge-to-edge on Android: stay clear of the 3-button navigation bar.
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
          maxLength={MAX_PROMPT_LENGTH}
          autoCorrect
          keyboardAppearance="dark"
          selectionColor={ColorPalette.accent}
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={() => canSend && onSend()}
          accessibilityLabel="Meme request"
        />
        <View style={styles.buttonSlot}>
          <ComposerButton phase={phase} canSend={canSend} onSend={onSend} onStop={onStop} />
        </View>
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
    // Set explicitly: iOS multiline inputs add their own top inset otherwise.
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
