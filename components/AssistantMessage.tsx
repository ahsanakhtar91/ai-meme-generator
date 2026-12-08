import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ColorPalette, { Fonts, Radius } from '../colors';
import { AlertIcon, RegenerateIcon } from './icons';

interface AssistantMessageProps {
  text: string;
  isError?: boolean;
  /** Shows a "Try again" button. */
  onRetry?: () => void;
  retryDisabled?: boolean;
}

/** A plain-text reply from the assistant: no bubble, just text on the background. */
function AssistantMessage({ text, isError, onRetry, retryDisabled }: AssistantMessageProps) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {isError && <AlertIcon color={ColorPalette.danger} size={18} />}
        <Text style={[styles.text, isError && styles.errorText]} selectable>
          {text}
        </Text>
      </View>
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          disabled={retryDisabled}
          style={({ pressed }) => [
            styles.retry,
            pressed && styles.retryPressed,
            retryDisabled && styles.retryDisabled,
          ]}
        >
          <RegenerateIcon color={ColorPalette.textPrimary} size={15} />
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

export default memo(AssistantMessage);

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    maxWidth: '90%',
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  text: {
    flexShrink: 1,
    fontFamily: Fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: ColorPalette.textPrimary,
  },
  errorText: {
    color: ColorPalette.textSecondary,
  },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: ColorPalette.surfaceRaised,
  },
  retryPressed: {
    backgroundColor: ColorPalette.surfacePressed,
  },
  retryDisabled: {
    opacity: 0.4,
  },
  retryText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: ColorPalette.textPrimary,
  },
});
