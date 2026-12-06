import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TextInput,
  Platform,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import SendIcon from '../assets/icons/send_icon.svg';
import { models, useLLMChatSession, useTextToImage } from 'react-native-executorch';
import type { ChatMessage } from 'react-native-executorch/llm';
import PauseIcon from '../assets/icons/pause_icon.svg';
import ColorPalette from '../colors';
import ImageMessages, { type GenerationPhase } from '../components/ImageMessages';
import { ImageMessage } from '../components/ImageMessageItem';
import { useIsFocused } from 'expo-router';
import Spinner from '../components/Spinner';
import { parseMemeText } from '../utils/memeText';
import { saveImageToCache } from '../utils/png';

export default function LLMScreenWrapper() {
  const isFocused = useIsFocused();
  return isFocused ? <LLMScreen /> : null;
}

const SYSTEM_PROMPT = `You are a witty meme writer. For every request, reply with ONLY one JSON object and nothing else:
{"top": "...", "bottom": "...", "scene": "..."}
- "top" and "bottom": the meme's top and bottom text, each under 7 words, funny and relevant to the request.
- "scene": a short visual description of the meme picture for an image generator (subject, setting, mood). Describe only what is seen; no text or captions in the picture.`;

// A worked example helps the 1B model stick to the JSON format.
const INITIAL_MESSAGES: ChatMessage[] = [
  { role: 'system', content: SYSTEM_PROMPT },
  { role: 'user', content: 'mondays at work' },
  {
    role: 'assistant',
    content:
      '{"top": "ME ON FRIDAY: SEE YOU MONDAY", "bottom": "ME ON MONDAY: WHO ARE YOU", "scene": "an exhausted office worker slumped over a desk with a huge pile of papers, morning light, photo"}',
  },
];

const IMAGE_STYLE = 'funny meme photo, expressive, high detail, sharp focus';

function messageText(message: ChatMessage | undefined): string {
  if (!message?.content) return '';
  if (typeof message.content === 'string') return message.content;
  return message.content.filter((part): part is string => typeof part === 'string').join('');
}

function LLMScreen() {
  const [isTextInputFocused, setIsTextInputFocused] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ImageMessage[]>([]);
  const [phase, setPhase] = useState<GenerationPhase>('idle');
  const textInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // LLM writes the caption and a picture description
  const textLLM = useLLMChatSession(models.llm.LLAMA3_2_1B.DEFAULT, {
    initialMessages: INITIAL_MESSAGES,
    generationConfig: { temperature: 0.8, maxNewTokens: 160 },
  });

  // SDXS: single-step 512x512 text-to-image
  const imageModel = useTextToImage(models.textToImage.SDXS_512_DREAMSHAPER.DEFAULT);

  useEffect(() => {
    if (imageModel.error) console.log('Image model error:', imageModel.error);
    if (textLLM.error) console.log('Text LLM error:', textLLM.error);
  }, [imageModel.error, textLLM.error]);

  const isGenerating = phase !== 'idle';

  const addMessage = (message: ImageMessage) => setChatHistory((prev) => [...prev, message]);

  const sendMessage = async () => {
    const prompt = userInput.trim();
    if (!prompt || isGenerating || !textLLM.sendMessage || !imageModel.generate) return;

    addMessage({ role: 'user', content: prompt });
    setUserInput('');
    textInputRef.current?.clear();

    try {
      setPhase('caption');
      const turn = await textLLM.sendMessage(prompt);
      if (turn.finishReason === 'cancelled') return;

      const reply = messageText([...turn.messages].reverse().find((m) => m.role === 'assistant'));
      console.log('Generated meme text:', reply);
      const { topText, bottomText, scene } = parseMemeText(reply, prompt);

      setPhase('image');
      const image = await imageModel.generate(`${scene}, ${IMAGE_STYLE}`);
      const imageUri = await saveImageToCache(image);

      addMessage({ role: 'assistant', content: '', image: imageUri, topText, bottomText });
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

  return (!textLLM.isReady || !imageModel.isReady) ? (
    <Spinner
      visible
      imageProgress={imageModel.downloadProgress}
      textProgress={textLLM.downloadProgress}
      textContent={
        textLLM.error || imageModel.error
          ? `Failed to load models: ${String(textLLM.error ?? imageModel.error)}`
          : undefined
      }
    />
  ) : (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <KeyboardAvoidingView
        style={styles.container}
        collapsable={false}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 120 : 40}
      >
        <View style={styles.container}>
          {/* Chat Messages */}
          <View style={styles.chatContainer}>
            {chatHistory.length === 0 && !isGenerating ? (
              <View style={styles.helloMessageContainer}>
                <Text style={styles.helloText}>Meme Generator</Text>
                <Text style={styles.bottomHelloText}>
                  Enter a prompt to generate a meme
                </Text>
                <Text style={styles.bottomHelloText}>
                  with AI-generated text and image
                </Text>
              </View>
            ) : (
              <ImageMessages chatHistory={chatHistory} phase={phase} />
            )}
          </View>

          {/* Input Area */}
          <View style={styles.bottomContainer}>
            <TextInput
              autoCorrect={false}
              onFocus={() => setIsTextInputFocused(true)}
              onBlur={() => setIsTextInputFocused(false)}
              style={{
                ...styles.textInput,
                borderColor: isTextInputFocused
                  ? ColorPalette.accent
                  : 'rgba(0, 212, 255, 0.3)',
              }}
              placeholder="Describe your meme idea..."
              placeholderTextColor={ColorPalette.textMuted}
              multiline={true}
              ref={textInputRef}
              onChangeText={(text: string) => setUserInput(text)}
              editable={!isGenerating}
            />
            {userInput && !isGenerating && (
              <TouchableOpacity
                style={styles.sendChatTouchable}
                onPress={sendMessage}
              >
                <SendIcon height={24} width={24} padding={4} margin={8} fill={ColorPalette.accent} />
              </TouchableOpacity>
            )}
            {phase === 'caption' && (
              <TouchableOpacity style={styles.sendChatTouchable} onPress={() => textLLM.stop?.()}>
                <PauseIcon height={24} width={24} padding={4} margin={8} fill={ColorPalette.accent} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1,
    paddingBottom: Platform.OS === 'android' ? 20 : 0,
  },
  container: {
    flex: 1,
    backgroundColor: ColorPalette.background,
  },
  chatContainer: {
    flex: 10,
    width: '100%',
    backgroundColor: ColorPalette.background,
  },
  helloMessageContainer: {
    flex: 10,
    width: '100%',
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
    lineHeight: 28,
    textAlign: 'center',
    color: ColorPalette.textSecondary,
    paddingHorizontal: 20,
  },
  bottomContainer: {
    height: 100,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 212, 255, 0.1)',
  },
  textInput: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 24,
    lineHeight: 19.6,
    fontFamily: 'regular',
    fontSize: 14,
    color: ColorPalette.textPrimary,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  sendChatTouchable: {
    height: '100%',
    width: 48,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
});
