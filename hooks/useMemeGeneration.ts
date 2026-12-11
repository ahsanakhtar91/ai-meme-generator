import { useState } from 'react';
import { newId, useConversations, type MemeMessage } from '../store/conversations';
import type { PreviousMeme } from '../utils/memePrompt';
import { deleteMemeImage } from '../utils/storage';
import type { MemeEngine } from './useMemeEngine';

export type GenerationPhase = 'caption' | 'image';

export interface PendingMeme {
  conversationId: string;
  phase: GenerationPhase;
  /** Set when an existing meme is being regenerated in place. */
  replaceId?: string;
  topText?: string;
  bottomText?: string;
}

export interface GenerateOptions {
  conversationId: string;
  request: string;
  previous?: PreviousMeme;
  /** Regenerate: the result takes this meme's place in the chat. */
  replaceMessage?: MemeMessage;
  /** Variation: reuse this meme's caption and scene, draw a new picture. */
  keepCaption?: MemeMessage;
}

/**
 * Runs one meme through caption → picture and writes the outcome, success or
 * failure, into the conversation. `pending` drives the in-progress card.
 */
export function useMemeGeneration(engine: MemeEngine) {
  const { append, replace } = useConversations();
  const [pending, setPending] = useState<PendingMeme | null>(null);

  const generate = async ({ conversationId, request, previous, replaceMessage, keepCaption }: GenerateOptions) => {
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
      if (!meme) return; // stopped by the user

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
      console.error('Meme generation failed', e);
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

  return { pending, generate };
}
