import { Pressable, StyleSheet, Text, View } from 'react-native';
import ColorPalette, { Fonts } from '../colors';
import type { ModelStatus } from '../hooks/useMemeEngine';

interface ModelStatusLineProps {
  text: ModelStatus;
  image: ModelStatus;
  onRetry: () => void;
}

/** Inside an open chat the loading card isn't shown, so this explains why Send is off. */
export default function ModelStatusLine({ text, image, onRetry }: ModelStatusLineProps) {
  const models = [text, image];

  if (models.some((m) => m.state === 'error')) {
    return (
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.line}>
        <Text style={[styles.text, styles.error]}>The AI models failed to load · Tap to retry</Text>
      </Pressable>
    );
  }

  const downloading = models.filter((m) => m.state === 'downloading');
  const progress = downloading.length
    ? ` ${Math.floor(downloading.reduce((sum, m) => sum + m.progress, 0) / downloading.length)}%`
    : '';
  return (
    <View style={styles.line}>
      <Text style={styles.text}>Loading the AI models…{progress}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    alignItems: 'center',
    paddingTop: 8,
  },
  text: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: ColorPalette.textMuted,
  },
  error: {
    color: ColorPalette.danger,
  },
});
