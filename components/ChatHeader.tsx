import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ColorPalette, { Fonts } from '../colors';
import IconButton from './IconButton';
import { MenuIcon, NewChatIcon } from './icons';

interface ChatHeaderProps {
  title: string;
  onOpenHistory: () => void;
  onNewChat: () => void;
  /** True when the open chat is already a new, empty one. */
  newChatDisabled: boolean;
}

export default function ChatHeader({ title, onOpenHistory, onNewChat, newChatDisabled }: ChatHeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <IconButton label="Conversation history" onPress={onOpenHistory}>
          <MenuIcon color={ColorPalette.textPrimary} size={22} />
        </IconButton>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        <IconButton label="New conversation" onPress={onNewChat} disabled={newChatDisabled}>
          <NewChatIcon color={ColorPalette.textPrimary} size={20} />
        </IconButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: ColorPalette.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ColorPalette.border,
  },
  row: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
    fontFamily: Fonts.medium,
    fontSize: 17,
    color: ColorPalette.textPrimary,
  },
});
