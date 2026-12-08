import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ColorPalette, { Fonts, Radius } from '../colors';

function UserMessage({ text }: { text: string }) {
  return (
    <View style={styles.bubble}>
      <Text style={styles.text} selectable>
        {text}
      </Text>
    </View>
  );
}

export default memo(UserMessage);

const styles = StyleSheet.create({
  bubble: {
    alignSelf: 'flex-end',
    maxWidth: '82%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    borderBottomRightRadius: 6,
    backgroundColor: ColorPalette.surfaceRaised,
  },
  text: {
    fontFamily: Fonts.regular,
    fontSize: 16,
    lineHeight: 22,
    color: ColorPalette.textPrimary,
  },
});
