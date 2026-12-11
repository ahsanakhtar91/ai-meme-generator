import { useCallback, useRef } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { PendingMeme } from '../hooks/useMemeGeneration';
import type { MemeMessage, Message } from '../store/conversations';
import AssistantMessage from './AssistantMessage';
import GeneratedMemeCard, { PendingMemeCard } from './GeneratedMemeCard';
import GenerationIndicator, { GENERATION_LABEL } from './GenerationIndicator';
import UserMessage from './UserMessage';

interface ChatMessageListProps {
  messages: Message[];
  pending: PendingMeme | null;
  modelsBusy: boolean;
  onRegenerate: (message: MemeMessage) => void;
  onVariation: (message: MemeMessage) => void;
  onEditCaption: (message: MemeMessage) => void;
  onRetry: (request: string, previous: MemeMessage['previous']) => void;
  onNotify: (text: string) => void;
}

const MAX_MEME_SIZE = 440;
const SIDE_PADDING = 16;
const ENTER = FadeInDown.duration(260);

/** Full width minus margins, capped so memes don't balloon on tablets. */
function useMemeSize() {
  const { width } = useWindowDimensions();
  return Math.min(width - SIDE_PADDING * 2, MAX_MEME_SIZE);
}

export default function ChatMessageList({
  messages,
  pending,
  modelsBusy,
  onRegenerate,
  onVariation,
  onEditCaption,
  onRetry,
  onNotify,
}: ChatMessageListProps) {
  const listRef = useRef<FlatList<Message>>(null);
  const memeSize = useMemeSize();
  // Anything older than the list itself was already there when the chat was
  // opened, and appears without animating.
  const mountedAt = useRef(Date.now());

  const renderMessage = useCallback(
    (item: Message) => {
      if (item.role === 'user') return <UserMessage text={item.text} />;

      if (item.kind === 'error') {
        const { request, previous } = item;
        return (
          <AssistantMessage
            text={item.text}
            isError
            retryDisabled={modelsBusy}
            onRetry={request ? () => onRetry(request, previous) : undefined}
          />
        );
      }

      if (pending?.replaceId === item.id) {
        return (
          <PendingMemeCard
            size={memeSize}
            phase={pending.phase}
            topText={pending.topText}
            bottomText={pending.bottomText}
          />
        );
      }

      return (
        <GeneratedMemeCard
          message={item}
          size={memeSize}
          modelsBusy={modelsBusy}
          onRegenerate={onRegenerate}
          onVariation={onVariation}
          onEditCaption={onEditCaption}
          onNotify={onNotify}
        />
      );
    },
    [memeSize, modelsBusy, pending, onRegenerate, onVariation, onEditCaption, onRetry, onNotify]
  );

  const renderItem = useCallback(
    ({ item }: { item: Message }) => (
      <Animated.View entering={item.createdAt > mountedAt.current ? ENTER : undefined} style={styles.item}>
        {renderMessage(item)}
      </Animated.View>
    ),
    [renderMessage]
  );

  const renderFooter = () => {
    // A regeneration renders in place of its meme, not at the bottom.
    if (!pending || pending.replaceId) return null;
    const waitingForCaption = pending.phase === 'caption' && !pending.topText;
    return (
      <Animated.View entering={ENTER} style={styles.item}>
        {waitingForCaption ? (
          <View style={styles.thinking}>
            <GenerationIndicator label={GENERATION_LABEL.caption} />
          </View>
        ) : (
          <PendingMemeCard
            size={memeSize}
            phase={pending.phase}
            topText={pending.topText}
            bottomText={pending.bottomText}
          />
        )}
      </Animated.View>
    );
  };

  return (
    <FlatList
      ref={listRef}
      data={messages}
      renderItem={renderItem}
      keyExtractor={(item) => item.id}
      extraData={pending}
      ListFooterComponent={renderFooter}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      // Memes are big images; keep fewer of them mounted off screen.
      initialNumToRender={6}
      windowSize={7}
      onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SIDE_PADDING,
    paddingTop: 16,
    paddingBottom: 8,
  },
  item: {
    marginBottom: 18,
  },
  thinking: {
    paddingVertical: 6,
  },
});
