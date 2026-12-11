import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ColorPalette, { Fonts, Radius } from '../colors';
import type { Caption } from '../utils/memeText';

const MAX_CAPTION_LENGTH = 80;

interface EditCaptionSheetProps {
  /** Null hides the sheet. */
  caption: Caption | null;
  onSave: (caption: Caption) => void;
  onClose: () => void;
}

function CaptionField({
  label,
  value,
  onChangeText,
  autoFocus,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        autoFocus={autoFocus}
        autoCapitalize="characters"
        keyboardAppearance="dark"
        selectionColor={ColorPalette.accent}
        placeholder="No text"
        placeholderTextColor={ColorPalette.textMuted}
        maxLength={MAX_CAPTION_LENGTH}
        multiline
        submitBehavior="blurAndSubmit"
        accessibilityLabel={label}
      />
    </View>
  );
}

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim().toUpperCase();

export default function EditCaptionSheet({ caption, onSave, onClose }: EditCaptionSheetProps) {
  const insets = useSafeAreaInsets();
  const [topText, setTopText] = useState(caption?.topText ?? '');
  const [bottomText, setBottomText] = useState(caption?.bottomText ?? '');

  // Reset the fields when a new caption opens. Done during render rather than
  // in an effect, so the sheet never paints a frame with the previous text.
  // On close the old text is kept, so it doesn't blank out mid fade.
  const [openedFor, setOpenedFor] = useState(caption);
  if (caption !== openedFor) {
    setOpenedFor(caption);
    if (caption) {
      setTopText(caption.topText);
      setBottomText(caption.bottomText);
    }
  }

  const save = () => onSave({ topText: normalize(topText), bottomText: normalize(bottomText) });

  return (
    <Modal visible={!!caption} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.handle} />
          <Text style={styles.title}>Edit caption</Text>
          <CaptionField label="Top text" value={topText} onChangeText={setTopText} autoFocus />
          <CaptionField label="Bottom text" value={bottomText} onChangeText={setBottomText} />
          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={save}
              style={({ pressed }) => [styles.button, styles.save, pressed && styles.pressed]}
            >
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  sheet: {
    backgroundColor: ColorPalette.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ColorPalette.borderStrong,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: ColorPalette.borderStrong,
    marginBottom: 14,
  },
  title: {
    fontFamily: Fonts.medium,
    fontSize: 18,
    color: ColorPalette.textPrimary,
    marginBottom: 16,
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: ColorPalette.textSecondary,
    marginBottom: 6,
  },
  input: {
    minHeight: 46,
    maxHeight: 96,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ColorPalette.borderStrong,
    backgroundColor: ColorPalette.background,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 12,
    fontFamily: Fonts.medium,
    fontSize: 16,
    color: ColorPalette.textPrimary,
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  button: {
    flex: 1,
    height: 46,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: {
    backgroundColor: ColorPalette.surfaceRaised,
  },
  save: {
    backgroundColor: ColorPalette.accent,
  },
  pressed: {
    opacity: 0.8,
  },
  cancelText: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: ColorPalette.textPrimary,
  },
  saveText: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: ColorPalette.onAccent,
  },
});
