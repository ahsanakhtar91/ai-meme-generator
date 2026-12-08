import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import ColorPalette, { Fonts, Radius } from '../colors';
import { SparklesIcon } from './icons';

const SUGGESTIONS = [
  'Monday mood',
  'Work struggles',
  'Programmer life',
  'When AI takes over',
  'Weekend expectations',
];

interface EmptyChatStateProps {
  onPick: (prompt: string) => void;
}

/** The welcome screen of a new chat, with a few prompts to start from. */
export default function EmptyChatState({ onPick }: EmptyChatStateProps) {
  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
    >
      <Animated.View entering={FadeIn.duration(300)} style={styles.content}>
        <View style={styles.badge}>
          <SparklesIcon color={ColorPalette.accent} size={24} />
        </View>
        <Text style={styles.heading}>What meme are we creating today?</Text>
        <Text style={styles.description}>
          Describe a moment, a mood or a struggle. I’ll write the caption and draw the picture, right on your phone.
        </Text>
        <View style={styles.suggestions}>
          {SUGGESTIONS.map((suggestion) => (
            <Pressable
              key={suggestion}
              accessibilityRole="button"
              accessibilityHint="Creates a meme about this"
              onPress={() => onPick(suggestion)}
              style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
            >
              <Text style={styles.chipText}>{suggestion}</Text>
            </Pressable>
          ))}
        </View>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  content: {
    alignItems: 'center',
  },
  badge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ColorPalette.accentSoft,
    marginBottom: 20,
  },
  heading: {
    fontFamily: Fonts.medium,
    fontSize: 24,
    lineHeight: 30,
    textAlign: 'center',
    color: ColorPalette.textPrimary,
    maxWidth: 300,
  },
  description: {
    fontFamily: Fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: ColorPalette.textSecondary,
    marginTop: 10,
    maxWidth: 320,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 28,
    maxWidth: 360,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    backgroundColor: ColorPalette.surface,
    borderWidth: 1,
    borderColor: ColorPalette.border,
  },
  chipPressed: {
    backgroundColor: ColorPalette.surfacePressed,
  },
  chipText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: ColorPalette.textPrimary,
  },
});
