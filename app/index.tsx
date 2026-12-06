import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import { models, useLLMChatSession, useTextToImage } from 'react-native-executorch';
import type { ChatMessage } from 'react-native-executorch/llm';
import SendIcon from '../assets/icons/send_icon.svg';
import PauseIcon from '../assets/icons/pause_icon.svg';
import ColorPalette from '../colors';
import ImageMessages, { type GenerationPhase } from '../components/ImageMessages';
import { ImageMessage } from '../components/ImageMessageItem';
import Spinner from '../components/Spinner';
import { captionLength, isEchoOfPrompt, isTooLong, parseMemeText } from '../utils/memeText';
import { saveImageToCache } from '../utils/png';

export default function LLMScreenWrapper() {
  const isFocused = useIsFocused();
  return isFocused ? <LLMScreen /> : null;
}

const TEXT_MODEL = models.llm.LFM2_5_1_2B.DEFAULT;
const IMAGE_MODEL = models.textToImage.SDXS_512_DREAMSHAPER.DEFAULT;

const SYSTEM_PROMPT = `You are a witty meme writer. The user gives a topic; you write a funny meme about it.
Reply with ONLY one JSON object and nothing else:
{"top": "...", "bottom": "...", "scene": "..."}
- "top": sets up a relatable situation about the topic (at most 6 words).
- "bottom": the punchline, an unexpected twist on the top line (at most 6 words).
- Keep it short and punchy: a meme is read in one second.
- Never just repeat or rephrase the topic. Every meme needs a joke.
- "scene": what the picture shows, for an image generator: a subject, an action, a setting and a mood. No text or letters in the picture.`;

// Worked examples teach the small model the format and the kind of joke. They
// are prefilled once; each meme request is then discarded after it's answered
// (see generateCaption), so the model never imitates its own earlier answers.
const EXAMPLES: [string, string][] = [
  [
    'mondays',
    '{"top": "ME ON FRIDAY: SEE YOU MONDAY", "bottom": "ME ON MONDAY: WHO ARE YOU", "scene": "an exhausted office worker slumped over a desk under a huge pile of papers, harsh morning light"}',
  ],
  [
    'coding',
    '{"top": "IT WORKS ON MY MACHINE", "bottom": "THEN WE SHIP YOUR MACHINE", "scene": "a smug programmer proudly holding up a dusty desktop computer in a messy office"}',
  ],
  [
    'gym',
    '{"top": "PAID FOR THE GYM ALL YEAR", "bottom": "MY BEST WORKOUT WAS CANCELLING IT", "scene": "a man asleep on a couch in gym clothes surrounded by snacks, cozy living room"}',
  ],
];

const INITIAL_MESSAGES: ChatMessage[] = [
  { role: 'system', content: SYSTEM_PROMPT },
  ...EXAMPLES.flatMap(([topic, answer]): ChatMessage[] => [
    { role: 'user', content: topic },
    { role: 'assistant', content: answer },
  ]),
];

const IMAGE_STYLE = 'funny meme photo, expressive faces, high detail, sharp focus';

function messageText(message: ChatMessage | undefined): string {
  if (!message?.content) return '';
  if (typeof message.content === 'string') return message.content;
  return message.content.filter((part): part is string => typeof part === 'string').join('');
}

function LLMScreen() {
  const insets = useSafeAreaInsets();
  const [isTextInputFocused, setIsTextInputFocused] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ImageMessage[]>([]);
  const [phase, setPhase] = useState<GenerationPhase>('idle');
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const userStoppedRef = useRef(false);

  const textLLM = useLLMChatSession(TEXT_MODEL, {
    initialMessages: INITIAL_MESSAGES,
    generationConfig: { temperature: 0.9, maxNewTokens: 160 },
  });
  const imageModel = useTextToImage(IMAGE_MODEL);

  const isGenerating = phase !== 'idle';
  const canSend = userInput.trim().length > 0 && !isGenerating;

  const addMessage = (message: ImageMessage) => setChatHistory((prev) => [...prev, message]);

  /**
   * Asks the LLM for a caption. Generation is stopped as soon as the JSON
   * object closes: that saves time, and a stopped turn is dropped from the
   * session's history, so every request starts from the same clean context.
   * Returns null if the user pressed stop.
   */
  const generateCaption = async (prompt: string, temperature: number) => {
    let reply = '';
    let gotAnswer = false;
    const turn = await textLLM.sendMessage!(
      prompt,
      (token) => {
        reply += token;
        if (!gotAnswer && reply.includes('}')) {
          gotAnswer = true;
          textLLM.stop?.();
        }
      },
      { temperature }
    );
    if (userStoppedRef.current) return null;
    if (turn.finishReason === 'stop') {
      // Finished without closing the JSON; this turn stays in history.
      reply = messageText([...turn.messages].reverse().find((m) => m.role === 'assistant'));
    }
    console.log('Generated meme text:', reply);
    return parseMemeText(reply, prompt);
  };

  const sendMessage = async () => {
    const prompt = userInput.trim();
    if (!prompt || isGenerating || !textLLM.sendMessage || !imageModel.generate) return;

    addMessage({ role: 'user', content: prompt });
    setUserInput('');
    userStoppedRef.current = false;

    try {
      setPhase('caption');
      let meme = await generateCaption(prompt, 0.9);
      const echoed = meme !== null && isEchoOfPrompt(meme, prompt);
      if (meme && (echoed || isTooLong(meme))) {
        console.log(echoed ? 'Caption repeats the prompt, retrying' : 'Caption too long, retrying');
        const retry = await generateCaption(prompt, echoed ? 1.1 : 0.9);
        if (retry === null) return;
        // An echo is never kept; between two long captions, keep the shorter.
        if (echoed || captionLength(retry) < captionLength(meme)) meme = retry;
      }
      if (!meme) return;

      setPhase('image');
      const image = await imageModel.generate(`${meme.scene}, ${IMAGE_STYLE}`);
      const imageUri = await saveImageToCache(image);

      addMessage({
        role: 'assistant',
        content: '',
        image: imageUri,
        topText: meme.topText,
        bottomText: meme.bottomText,
      });
    } catch (e) {
      console.error('Error generating:', e);
      addMessage({
        role: 'assistant',
        content: `Error generating: ${e instanceof Error ? e.message : 'Unknown error'}`,
      });
    } finally {
      setPhase('idle');
    }
  };

  const stopGenerating = () => {
    userStoppedRef.current = true;
    textLLM.stop?.();
  };

  if (!textLLM.isReady || !imageModel.isReady) {
    const error = textLLM.error ?? imageModel.error;
    return (
      <Spinner
        visible
        imageProgress={imageModel.downloadProgress}
        textProgress={textLLM.downloadProgress}
        textContent={error ? `Failed to load models: ${String(error)}` : undefined}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={keyboardOffset}
    >
      <View
        ref={containerRef}
        style={styles.container}
        // The header sits above this screen; the keyboard offset is wherever
        // this screen starts on the window.
        onLayout={() =>
          containerRef.current?.measureInWindow((_x, y) => setKeyboardOffset(y))
        }
      >
        <View style={styles.chatContainer}>
          {chatHistory.length === 0 && !isGenerating ? (
            <View style={styles.helloMessageContainer}>
              <Text style={styles.helloText}>Meme Generator</Text>
              <Text style={styles.bottomHelloText}>
                Describe a topic and get a meme{'\n'}with an AI-written caption and picture
              </Text>
            </View>
          ) : (
            <ImageMessages chatHistory={chatHistory} phase={phase} />
          )}
        </View>

        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TextInput
            style={[
              styles.textInput,
              { borderColor: isTextInputFocused ? ColorPalette.accent : 'rgba(0, 212, 255, 0.3)' },
            ]}
            value={userInput}
            onChangeText={setUserInput}
            onFocus={() => setIsTextInputFocused(true)}
            onBlur={() => setIsTextInputFocused(false)}
            placeholder="Describe your meme idea..."
            placeholderTextColor={ColorPalette.textMuted}
            editable={!isGenerating}
            multiline
            maxLength={200}
            autoCorrect={false}
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={sendMessage}
          />
          {phase === 'caption' ? (
            <TouchableOpacity style={styles.actionButton} onPress={stopGenerating}>
              <PauseIcon height={22} width={22} fill={ColorPalette.accent} />
            </TouchableOpacity>
          ) : phase === 'image' ? (
            <View style={styles.actionButton}>
              <ActivityIndicator color={ColorPalette.accent} />
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.actionButton, !canSend && styles.actionButtonDisabled]}
              onPress={sendMessage}
              disabled={!canSend}
            >
              <SendIcon height={22} width={22} fill={ColorPalette.accent} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ColorPalette.background,
  },
  chatContainer: {
    flex: 1,
    width: '100%',
  },
  helloMessageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helloText: {
    fontFamily: 'medium',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 12,
    color: ColorPalette.accent,
  },
  bottomHelloText: {
    fontFamily: 'regular',
    fontSize: 16,
    lineHeight: 26,
    textAlign: 'center',
    color: ColorPalette.textSecondary,
    paddingHorizontal: 20,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingTop: 10,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 212, 255, 0.1)',
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1.5,
    borderRadius: 22,
    fontFamily: 'regular',
    fontSize: 16,
    lineHeight: 20,
    color: ColorPalette.textPrimary,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 16,
    // Explicit vertical padding: iOS multiline inputs otherwise add their own top inset.
    paddingTop: 11,
    paddingBottom: 11,
  },
  actionButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 212, 255, 0.12)',
  },
  actionButtonDisabled: {
    opacity: 0.35,
  },
});
