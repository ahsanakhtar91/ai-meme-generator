import { useRef } from 'react';
import { models, useLLMChatSession, useTextToImage } from 'react-native-executorch';
import type { ChatMessage } from 'react-native-executorch/llm';
import { captionFlaw, captionLength, parseMemeText, type MemeText } from '../utils/memeText';
import {
  applyFormat,
  imagePrompt,
  INITIAL_MESSAGES,
  pickFormat,
  userMessage,
  type MemeFormat,
  type PreviousMeme,
} from '../utils/memePrompt';
import { saveMemeImage } from '../utils/storage';

const TEXT_MODEL = models.llm.GEMMA4_E2B.DEFAULT;
const IMAGE_MODEL = models.textToImage.SDXS_512_DREAMSHAPER.DEFAULT;

// High enough that regenerate gives a genuinely different joke. 160 tokens
// fits a full JSON answer with room to spare; we stop at the "}" anyway.
const TEMPERATURE = 0.9;
const MAX_NEW_TOKENS = 160;

export type ModelState = 'downloading' | 'loading' | 'ready' | 'error';

export interface ModelStatus {
  state: ModelState;
  /** 0–100 */
  progress: number;
  error?: string;
}

function statusOf(model: { isReady: boolean; error?: unknown; downloadProgress: number }): ModelStatus {
  const progress = model.downloadProgress;
  if (model.error) {
    const error = model.error instanceof Error ? model.error.message : String(model.error);
    return { state: 'error', progress, error };
  }
  if (model.isReady) return { state: 'ready', progress: 100 };
  // Downloaded but not ready yet means the weights are loading into memory.
  return { state: progress < 100 ? 'downloading' : 'loading', progress };
}

function messageText(message: ChatMessage | undefined): string {
  if (!message?.content) return '';
  if (typeof message.content === 'string') return message.content;
  return message.content.filter((part): part is string => typeof part === 'string').join('');
}

/** Owns both on-device models: Gemma writes the caption, SDXS draws the picture. */
export function useMemeEngine() {
  const textLLM = useLLMChatSession(TEXT_MODEL, {
    initialMessages: INITIAL_MESSAGES,
    generationConfig: { temperature: TEMPERATURE, maxNewTokens: MAX_NEW_TOKENS },
  });
  const imageModel = useTextToImage(IMAGE_MODEL);
  const userStoppedRef = useRef(false);

  /**
   * We stop generating the moment the JSON closes. Besides saving time, a
   * stopped turn is dropped from the session history, so every request starts
   * from the same clean few-shot context. Resolves to null if the user stopped.
   */
  const generateCaption = async (request: string, format: MemeFormat, previous?: PreviousMeme) => {
    let reply = '';
    let gotAnswer = false;
    const turn = await textLLM.sendMessage!(
      userMessage(request, format, previous),
      (token) => {
        reply += token;
        if (!gotAnswer && reply.includes('}')) {
          gotAnswer = true;
          textLLM.stop?.();
        }
      },
      { temperature: TEMPERATURE }
    );
    if (userStoppedRef.current) return null;
    if (turn.finishReason === 'stop') {
      // Ran to the end without closing the JSON, so this turn stays in history.
      reply = messageText(turn.messages.findLast((m) => m.role === 'assistant'));
    }
    if (__DEV__) console.log(`Caption (${format.name}):`, reply);
    return applyFormat(parseMemeText(reply, request), format);
  };

  /** Retries once, in a different format, if the caption fails the quality checks. */
  const writeCaption = async (request: string, previous?: PreviousMeme): Promise<MemeText | null> => {
    userStoppedRef.current = false;
    const format = pickFormat();
    const meme = await generateCaption(request, format, previous);
    if (!meme) return null;
    const flaw = captionFlaw(meme, request, previous);
    if (flaw === 0) return meme;
    if (__DEV__) console.log(`Caption flaw ${flaw}, retrying in another format`);
    // A different format gives the model a fresh angle on the same topic.
    const retry = await generateCaption(request, pickFormat(format), previous);
    if (!retry) return null;
    // Keep the less flawed attempt; on a tie, the shorter one.
    const retryFlaw = captionFlaw(retry, request, previous);
    if (retryFlaw < flaw || (retryFlaw === flaw && captionLength(retry) < captionLength(meme))) {
      return retry;
    }
    return meme;
  };

  /** Resolves to the saved image's file name. */
  const drawPicture = async (scene: string): Promise<string> => {
    if (!imageModel.generate) throw new Error('The image model is not loaded');
    const image = await imageModel.generate(imagePrompt(scene));
    return saveMemeImage(image);
  };

  const stop = () => {
    userStoppedRef.current = true;
    textLLM.stop?.();
  };

  return {
    text: statusOf(textLLM),
    image: statusOf(imageModel),
    isReady: textLLM.isReady && imageModel.isReady && !!textLLM.sendMessage,
    writeCaption,
    drawPicture,
    stop,
  };
}

export type MemeEngine = ReturnType<typeof useMemeEngine>;
