import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useNavigation } from 'expo-router';
import type { DrawerNavigationProp } from 'expo-router/drawer';
import ColorPalette from '../colors';
import ChatHeader from '../components/ChatHeader';
import ChatMessageList from '../components/ChatMessageList';
import EditCaptionSheet from '../components/EditCaptionSheet';
import EmptyChatState from '../components/EmptyChatState';
import MessageComposer from '../components/MessageComposer';
import ModelLoadingScreen from '../components/ModelLoadingScreen';
import ModelStatusLine from '../components/ModelStatusLine';
import Toast from '../components/Toast';
import { useEvent } from '../hooks/useEvent';
import { useMemeEngine } from '../hooks/useMemeEngine';
import { useMemeGeneration } from '../hooks/useMemeGeneration';
import { useToast } from '../hooks/useToast';
import { lastMeme, newId, useConversations, type MemeMessage } from '../store/conversations';
import type { PreviousMeme } from '../utils/memePrompt';
import type { Caption } from '../utils/memeText';

const APP_TITLE = 'Meme Generator';

export default function ChatRoute() {
  // react-native-executorch has no "retry load", so a remount is the retry.
  // Finished downloads stay on disk and aren't fetched again.
  const [attempt, setAttempt] = useState(0);
  return <ChatScreen key={attempt} onRetryModels={() => setAttempt((n) => n + 1)} />;
}

function composerPlaceholder(modelsReady: boolean, hasMeme: boolean) {
  if (!modelsReady) return 'Waiting for the AI models…';
  return hasMeme ? 'Ask for changes, or a new meme…' : 'Describe the meme you want to create…';
}

function ChatScreen({ onRetryModels }: { onRetryModels: () => void }) {
  const navigation = useNavigation<DrawerNavigationProp<{ index: undefined }>>();
  const engine = useMemeEngine();
  const { loaded, active, create, append, updateMeme, select } = useConversations();
  const { pending, generate } = useMemeGeneration(engine);
  const toast = useToast();
  const [input, setInput] = useState('');
  const [editing, setEditing] = useState<{ conversationId: string; message: MemeMessage } | null>(null);

  const canGenerate = pending === null && engine.isReady;
  const messages = active?.messages ?? [];
  const visiblePending = pending?.conversationId === active?.id ? pending : null;

  const send = (text: string) => {
    const request = text.replace(/\s+/g, ' ').trim();
    if (!request || !canGenerate) return;
    // Follow-ups like "make it funnier" are about the chat's latest meme.
    const latest = lastMeme(active);
    const previous = latest && { topText: latest.topText, bottomText: latest.bottomText };
    const conversationId = active?.id ?? create(request);
    append(conversationId, { id: newId(), role: 'user', text: text.trim(), createdAt: Date.now() });
    Keyboard.dismiss();
    setInput('');
    generate({ conversationId, request, previous });
  };

  // Stable handlers: the meme cards are memoized and shouldn't re-render on
  // every keystroke in the composer.
  const onRegenerate = useEvent((message: MemeMessage) => {
    if (!active || !canGenerate) return;
    const { request, previous } = message;
    generate({ conversationId: active.id, request, previous, replaceMessage: message });
  });

  const onVariation = useEvent((message: MemeMessage) => {
    if (!active || !canGenerate) return;
    const { request, previous } = message;
    generate({ conversationId: active.id, request, previous, keepCaption: message });
  });

  const onRetry = useEvent((request: string, previous?: PreviousMeme) => {
    if (!active || !canGenerate) return;
    generate({ conversationId: active.id, request, previous });
  });

  const onEditCaption = useEvent((message: MemeMessage) => {
    if (active) setEditing({ conversationId: active.id, message });
  });

  const saveCaption = (caption: Caption) => {
    if (editing) updateMeme(editing.conversationId, editing.message.id, caption);
    setEditing(null);
  };

  const openHistory = () => {
    Keyboard.dismiss();
    navigation.openDrawer();
  };

  const startNewChat = () => {
    select(null);
    setInput('');
  };

  const renderBody = () => {
    if (!loaded) return null;
    if (messages.length > 0 || visiblePending) {
      return (
        <ChatMessageList
          // A fresh list per chat, so only messages added while it's open animate in.
          key={active?.id}
          messages={messages}
          pending={visiblePending}
          modelsBusy={!canGenerate}
          onRegenerate={onRegenerate}
          onVariation={onVariation}
          onEditCaption={onEditCaption}
          onRetry={onRetry}
          onNotify={toast.show}
        />
      );
    }
    if (!engine.isReady) {
      return <ModelLoadingScreen text={engine.text} image={engine.image} onRetry={onRetryModels} />;
    }
    return <EmptyChatState onPick={send} />;
  };

  return (
    <View style={styles.screen}>
      <ChatHeader
        title={active?.title ?? APP_TITLE}
        onOpenHistory={openHistory}
        onNewChat={startNewChat}
        newChatDisabled={!active}
      />
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        <View style={styles.fill}>
          {renderBody()}
          <Toast message={toast.message} />
        </View>
        {!engine.isReady && messages.length > 0 && (
          <ModelStatusLine text={engine.text} image={engine.image} onRetry={onRetryModels} />
        )}
        <MessageComposer
          value={input}
          onChangeText={setInput}
          onSend={() => send(input)}
          onStop={engine.stop}
          phase={pending?.phase ?? null}
          disabled={!engine.isReady}
          placeholder={composerPlaceholder(engine.isReady, !!lastMeme(active))}
        />
      </KeyboardAvoidingView>
      <EditCaptionSheet caption={editing?.message ?? null} onSave={saveCaption} onClose={() => setEditing(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ColorPalette.background,
  },
  fill: {
    flex: 1,
  },
});
