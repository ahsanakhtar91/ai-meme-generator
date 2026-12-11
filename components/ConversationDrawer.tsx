import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DrawerContentComponentProps } from 'expo-router/drawer';
import ColorPalette, { Fonts, Radius } from '../colors';
import { isMemeMessage, useConversations, type Conversation } from '../store/conversations';
import { ChatIcon, PlusIcon } from './icons';

const DAY_MS = 24 * 60 * 60 * 1000;

function relativeDate(time: number): string {
  const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  // Rounded, not floored: a DST day is 23 or 25 hours long.
  const days = Math.round((startOfDay(Date.now()) - startOfDay(time)) / DAY_MS);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function memeCount(conversation: Conversation): string {
  const count = conversation.messages.filter(isMemeMessage).length;
  return count === 1 ? '1 meme' : `${count} memes`;
}

export default function ConversationDrawer({ navigation }: DrawerContentComponentProps) {
  const insets = useSafeAreaInsets();
  const { conversations, active, select, remove } = useConversations();

  const open = (id: string | null) => {
    select(id);
    navigation.closeDrawer();
  };

  const confirmDelete = (conversation: Conversation) =>
    Alert.alert('Delete chat?', `“${conversation.title}” and its memes will be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove(conversation.id) },
    ]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <Text style={styles.heading}>Chats</Text>

      <Pressable
        accessibilityRole="button"
        onPress={() => open(null)}
        style={({ pressed }) => [styles.newChat, pressed && styles.newChatPressed]}
      >
        <PlusIcon color={ColorPalette.onAccent} size={18} strokeWidth={2.4} />
        <Text style={styles.newChatText}>New meme</Text>
      </Pressable>

      <FlatList
        data={conversations}
        keyExtractor={(c) => c.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 16 }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <Text style={styles.empty}>Your memes will show up here, so you can come back to them.</Text>
        }
        renderItem={({ item }) => {
          const isActive = item.id === active?.id;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              accessibilityHint="Long press to delete"
              onPress={() => open(item.id)}
              onLongPress={() => confirmDelete(item)}
              style={({ pressed }) => [
                styles.item,
                isActive && styles.itemActive,
                pressed && !isActive && styles.itemPressed,
              ]}
            >
              <ChatIcon color={isActive ? ColorPalette.accent : ColorPalette.textMuted} size={17} />
              <View style={styles.itemText}>
                <Text style={[styles.itemTitle, isActive && styles.itemTitleActive]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.itemDetail} numberOfLines={1}>
                  {relativeDate(item.updatedAt)} · {memeCount(item)}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ColorPalette.surface,
    paddingHorizontal: 12,
  },
  heading: {
    fontFamily: Fonts.medium,
    fontSize: 22,
    color: ColorPalette.textPrimary,
    marginHorizontal: 8,
    marginBottom: 16,
  },
  newChat: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: ColorPalette.accent,
    marginBottom: 16,
  },
  newChatPressed: {
    opacity: 0.85,
  },
  newChatText: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: ColorPalette.onAccent,
  },
  list: {
    gap: 2,
  },
  empty: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: ColorPalette.textMuted,
    marginHorizontal: 8,
    marginTop: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  itemActive: {
    backgroundColor: ColorPalette.accentSoft,
  },
  itemPressed: {
    backgroundColor: ColorPalette.surfaceRaised,
  },
  itemText: {
    flex: 1,
  },
  itemTitle: {
    fontFamily: Fonts.regular,
    fontSize: 15,
    color: ColorPalette.textPrimary,
  },
  itemTitleActive: {
    fontFamily: Fonts.medium,
    color: ColorPalette.accent,
  },
  itemDetail: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: ColorPalette.textMuted,
    marginTop: 3,
  },
});
