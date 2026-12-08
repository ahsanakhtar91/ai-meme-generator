import { useCallback, useRef, type ReactElement } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { MemeMessage, Message } from '../store/conversations';
import AssistantMessage from './AssistantMessage';
import GeneratedMemeCard, { PendingMemeCard, type GenerationPhase } from './GeneratedMemeCard';
import GenerationIndicator from './GenerationIndicator';
import { GENERATION_STATUS } from './GeneratedMemeCard';
import UserMessage from './UserMessage';

export interface PendingMeme {
  phase: GenerationPhase;
  /** Set when an existing meme is being regenerated in place. */
  replaceId?: string;
  topText?: string;
  bottomText?: string;
}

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

/** Width of a meme card: the screen minus its margins, capped on tablets. */
export function useMemeSize() {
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
  // Messages already there when the list appears (an opened chat) show at
  // once; only new ones animate in.
  const shownAt = useRef(Date.now());

  const renderItem = useCallback(
    ({ item }: { item: Message }) => {
      let content: ReactElement;
      if (item.role === 'user') {
        content = <UserMessage text={item.text} />;
      } else if (item.kind === 'error') {
        content = (
          <AssistantMessage
            text={item.text}
            isError
            retryDisabled={modelsBusy}
            onRetry={item.request ? () => onRetry(item.request!, item.previous) : undefined}
          />
        );
      } else if (pending?.replaceId === item.id) {
        content = (
          <PendingMemeCard
            size={memeSize}
            phase={pending.phase}
            topText={pending.topText}
            bottomText={pending.bottomText}
          />
        );
      } else {
        content = (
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
      }
      const isNew = item.createdAt > shownAt.current;
      return (
        <Animated.View entering={isNew ? FadeInDown.duration(260) : undefined} style={styles.item}>
          {content}
        </Animated.View>
      );
    },
    [memeSize, modelsBusy, pending, onRegenerate, onVariation, onEditCaption, onRetry, onNotify]
  );

  const footer = () => {
    if (!pending || pending.replaceId) return null;
    return (
      <Animated.View entering={FadeInDown.duration(260)} style={styles.item}>
        {pending.phase === 'caption' && !pending.topText ? (
          <View style={styles.thinking}>
            <GenerationIndicator label={GENERATION_STATUS.caption} />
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
      ListFooterComponent={footer}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      // Memes are large: keep fewer of them rendered off screen.
      initialNumToRender={6}
      windowSize={7}
      // Keep the newest message in view as content grows (new message, status, keyboard).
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
