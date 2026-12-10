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

export type ModelState = 'downloading' | 'loading' | 'ready' | 'error';

export interface ModelStatus {
  state: ModelState;
  /** Download progress, 0–100. */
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
  // A finished download still has to be loaded into memory before it can run.
  return { state: progress < 100 ? 'downloading' : 'loading', progress };
}

function messageText(message: ChatMessage | undefined): string {
  if (!message?.content) return '';
  if (typeof message.content === 'string') return message.content;
  return message.content.filter((part): part is string => typeof part === 'string').join('');
}

/** Loads the on-device text and image models and turns a request into a meme. */
export function useMemeEngine() {
  const textLLM = useLLMChatSession(TEXT_MODEL, {
    initialMessages: INITIAL_MESSAGES,
    generationConfig: { temperature: 0.9, maxNewTokens: 160 },
  });
  const imageModel = useTextToImage(IMAGE_MODEL);
  const userStoppedRef = useRef(false);

  /**
   * Asks the LLM for a caption. Generation is stopped as soon as the JSON
   * object closes: that saves time, and a stopped turn is dropped from the
   * session's history, so every request starts from the same clean context.
   * Returns null if the user pressed stop.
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
      { temperature: 0.9 }
    );
    if (userStoppedRef.current) return null;
    if (turn.finishReason === 'stop') {
      // Finished without closing the JSON; this turn stays in history.
      reply = messageText([...turn.messages].reverse().find((m) => m.role === 'assistant'));
    }
    console.log(`Generated meme text (${format.name}):`, reply);
    return applyFormat(parseMemeText(reply, request), format);
  };

  /** Writes a caption and a scene for the request. Returns null if stopped. */
  const writeCaption = async (request: string, previous?: PreviousMeme): Promise<MemeText | null> => {
    userStoppedRef.current = false;
    const format = pickFormat();
    const meme = await generateCaption(request, format, previous);
    if (!meme) return null;
    const flaw = captionFlaw(meme, request, previous);
    if (flaw === 0) return meme;
    console.log(`Caption flawed (${flaw}), retrying`);
    // A different format gives the model a fresh angle on the topic.
    const retry = await generateCaption(request, pickFormat(format), previous);
    if (!retry) return null;
    // Keep the less flawed attempt; with the same flaw, the shorter one.
    const retryFlaw = captionFlaw(retry, request, previous);
    if (retryFlaw < flaw || (retryFlaw === flaw && captionLength(retry) < captionLength(meme))) {
      return retry;
    }
    return meme;
  };

  /** Draws the scene and returns the stored image's file name. */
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
