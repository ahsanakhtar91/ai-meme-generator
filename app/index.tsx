import { useCallback, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from 'expo-router';
import type { DrawerNavigationProp } from 'expo-router/drawer';
import ColorPalette, { Fonts } from '../colors';
import ChatHeader from '../components/ChatHeader';
import ChatMessageList, { type PendingMeme } from '../components/ChatMessageList';
import EditCaptionSheet, { type Caption } from '../components/EditCaptionSheet';
import EmptyChatState from '../components/EmptyChatState';
import MessageComposer from '../components/MessageComposer';
import ModelLoadingScreen from '../components/ModelLoadingScreen';
import Toast from '../components/Toast';
import { useMemeEngine, type MemeEngine } from '../hooks/useMemeEngine';
import {
  lastMeme,
  newId,
  useConversations,
  type MemeMessage,
} from '../store/conversations';
import type { PreviousMeme } from '../utils/memePrompt';
import { deleteMemeImage } from '../utils/storage';

const APP_TITLE = 'Meme Generator';

export default function ChatRoute() {
  // The library has no "retry loading" call; remounting the screen reloads the
  // models. Downloads that already finished are kept.
  const [attempt, setAttempt] = useState(0);
  return <ChatScreen key={attempt} onRetryModels={() => setAttempt((n) => n + 1)} />;
}

interface Pending extends PendingMeme {
  conversationId: string;
}

interface RunOptions {
  conversationId: string;
  request: string;
  previous?: PreviousMeme;
  /** Regenerate: the new meme takes this one's place. */
  replaceMessage?: MemeMessage;
  /** Variation: keep this meme's caption and draw a new picture. */
  keepCaption?: MemeMessage;
}

function ChatScreen({ onRetryModels }: { onRetryModels: () => void }) {
  const navigation = useNavigation<DrawerNavigationProp<{ index: undefined }>>();
  const engine = useMemeEngine();
  const { loaded, active, create, append, replace, updateMeme, select } = useConversations();
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [editing, setEditing] = useState<{ conversationId: string; message: MemeMessage } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const busy = pending !== null;
  const modelsBusy = busy || !engine.isReady;
  const messages = active?.messages ?? [];
  const visiblePending = pending && pending.conversationId === active?.id ? pending : null;

  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  /** Makes a meme for the request and adds it to the conversation. */
  const run = async ({ conversationId, request, previous, replaceMessage, keepCaption }: RunOptions) => {
    setPending({
      conversationId,
      phase: keepCaption ? 'image' : 'caption',
      replaceId: replaceMessage?.id,
      topText: keepCaption?.topText,
      bottomText: keepCaption?.bottomText,
    });
    try {
      const meme = keepCaption
        ? { topText: keepCaption.topText, bottomText: keepCaption.bottomText, scene: keepCaption.scene }
        : await engine.writeCaption(request, previous);
      if (!meme) return; // Stopped by the user.

      setPending((p) => p && { ...p, phase: 'image', topText: meme.topText, bottomText: meme.bottomText });
      const imageFile = await engine.drawPicture(meme.scene);

      const message: MemeMessage = {
        id: newId(),
        role: 'assistant',
        kind: 'meme',
        imageFile,
        ...meme,
        request,
        previous,
        createdAt: Date.now(),
      };
      if (replaceMessage) {
        replace(conversationId, replaceMessage.id, message);
        deleteMemeImage(replaceMessage.imageFile);
      } else {
        append(conversationId, message);
      }
    } catch (e) {
      console.error('Error generating:', e);
      const reason = e instanceof Error ? e.message : 'Unknown error';
      append(conversationId, {
        id: newId(),
        role: 'assistant',
        kind: 'error',
        text: `Couldn’t make that meme. ${reason}`,
        request,
        previous,
        createdAt: Date.now(),
      });
    } finally {
      setPending(null);
    }
  };

  const send = (text: string) => {
    const request = text.replace(/\s+/g, ' ').trim();
    if (!request || busy || !engine.isReady) return;
    // A follow-up such as "make it funnier" refers to the chat's latest meme.
    const latest = lastMeme(active);
    const previous = latest && { topText: latest.topText, bottomText: latest.bottomText };
    const conversationId = active?.id ?? create(request);
    append(conversationId, { id: newId(), role: 'user', text: text.trim(), createdAt: Date.now() });
    setInput('');
    run({ conversationId, request, previous });
  };

  // The meme cards are memoized; route their actions through a ref so the
  // callbacks stay stable while typing re-renders the screen.
  const current = useRef({ run, engine, active, busy });
  current.current = { run, engine, active, busy };

  /** The open conversation, if the models are free to work on it. */
  const conversationForModels = () => {
    const { busy: isBusy, engine: models, active: conversation } = current.current;
    return !isBusy && models.isReady ? conversation : null;
  };

  const onRegenerate = useCallback((message: MemeMessage) => {
    const conversation = conversationForModels();
    if (!conversation) return;
    current.current.run({
      conversationId: conversation.id,
      request: message.request,
      previous: message.previous,
      replaceMessage: message,
    });
  }, []);

  const onVariation = useCallback((message: MemeMessage) => {
    const conversation = conversationForModels();
    if (!conversation) return;
    current.current.run({
      conversationId: conversation.id,
      request: message.request,
      previous: message.previous,
      keepCaption: message,
    });
  }, []);

  const onRetry = useCallback((request: string, previous?: PreviousMeme) => {
    const conversation = conversationForModels();
    if (!conversation) return;
    current.current.run({ conversationId: conversation.id, request, previous });
  }, []);

  const onEditCaption = useCallback((message: MemeMessage) => {
    const conversation = current.current.active;
    if (conversation) setEditing({ conversationId: conversation.id, message });
  }, []);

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

  let placeholder = 'Describe the meme you want to create…';
  if (!engine.isReady) placeholder = 'Waiting for the AI models…';
  else if (lastMeme(active)) placeholder = 'Ask for changes, or a new meme…';

  const modelsFailed = engine.text.state === 'error' || engine.image.state === 'error';
  let content = null;
  if (loaded && messages.length === 0 && !visiblePending) {
    content = engine.isReady ? (
      <EmptyChatState onPick={send} />
    ) : (
      <ModelLoadingScreen text={engine.text} image={engine.image} onRetry={onRetryModels} />
    );
  } else if (loaded) {
    content = (
      <ChatMessageList
        // A fresh list per chat, so only messages added while it is open animate in.
        key={active?.id}
        messages={messages}
        pending={visiblePending}
        modelsBusy={modelsBusy}
        onRegenerate={onRegenerate}
        onVariation={onVariation}
        onEditCaption={onEditCaption}
        onRetry={onRetry}
        onNotify={notify}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <ChatHeader
        title={active?.title ?? APP_TITLE}
        onOpenHistory={openHistory}
        onNewChat={startNewChat}
        newChatDisabled={!active}
      />
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.content}>
          {content}
          <Toast message={toast} />
        </View>
        {/* In an open chat the loading card is not shown; say why sending is off. */}
        {!engine.isReady && messages.length > 0 && (
          <ModelStatusLine engine={engine} failed={modelsFailed} onRetry={onRetryModels} />
        )}
        <MessageComposer
          value={input}
          onChangeText={setInput}
          onSend={() => send(input)}
          onStop={engine.stop}
          phase={pending?.phase ?? null}
          disabled={!engine.isReady}
          placeholder={placeholder}
        />
      </KeyboardAvoidingView>
      <EditCaptionSheet
        caption={editing?.message ?? null}
        onSave={saveCaption}
        onClose={() => setEditing(null)}
      />
    </View>
  );
}

function ModelStatusLine({ engine, failed, onRetry }: { engine: MemeEngine; failed: boolean; onRetry: () => void }) {
  if (failed) {
    return (
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.statusLine}>
        <Text style={[styles.statusText, styles.statusError]}>The AI models failed to load · Tap to retry</Text>
      </Pressable>
    );
  }
  const downloading = [engine.text, engine.image].filter((m) => m.state === 'downloading');
  const progress = downloading.length
    ? ` ${Math.floor(downloading.reduce((sum, m) => sum + m.progress, 0) / downloading.length)}%`
    : '';
  return (
    <View style={styles.statusLine}>
      <Text style={styles.statusText}>Loading the AI models…{progress}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ColorPalette.background,
  },
  body: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  statusLine: {
    alignItems: 'center',
    paddingTop: 8,
  },
  statusText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: ColorPalette.textMuted,
  },
  statusError: {
    color: ColorPalette.danger,
  },
});
