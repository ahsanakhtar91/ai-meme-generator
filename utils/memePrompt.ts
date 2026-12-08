import type { ChatMessage } from 'react-native-executorch/llm';

import { stripLabel, type MemeText } from './memeText';

/**
 * Meme formats the LLM fills in. A small model is bad at inventing a joke from
 * scratch but good at completing a familiar structure, so each request names
 * one format and the examples show what a good answer in it looks like.
 *
 * The model writes only the content of each line; the code adds the labels
 * ("EXPECTATION:", "POV:", ...), so the structure can't come out garbled.
 */
export interface MemeFormat {
  name: string;
  rule: string;
  topLabel?: string;
  bottomLabel?: string;
  example: { topic: string; top: string; bottom: string; scene: string };
}

export const MEME_FORMATS: MemeFormat[] = [
  {
    name: 'EXPECTATION / REALITY',
    rule: 'top is what you hope will happen; bottom is the disappointing truth',
    topLabel: 'EXPECTATION:',
    bottomLabel: 'REALITY:',
    example: {
      topic: 'working from home',
      top: 'SO PRODUCTIVE AT HOME',
      bottom: 'STILL IN PAJAMAS AT 3PM',
      scene: 'a sleepy person in pajamas on a couch with a laptop and snacks',
    },
  },
  {
    name: 'POV',
    rule: 'top is a relatable situation, written to "you"; bottom is the painful consequence',
    topLabel: 'POV:',
    example: {
      topic: 'group projects',
      top: 'YOU DID THE WHOLE PROJECT',
      bottom: 'THEY ALL GET THE SAME GRADE',
      scene: 'an exhausted student next to smiling classmates giving thumbs up in a classroom',
    },
  },
  {
    name: 'ME / ALSO ME',
    rule: 'top is a good intention; bottom is you doing the exact opposite',
    topLabel: 'ME:',
    bottomLabel: 'ALSO ME:',
    example: {
      topic: 'sleep',
      top: 'SLEEPING EARLY TONIGHT',
      bottom: '3AM, ONE MORE VIDEO',
      scene: 'a wide awake person in bed lit by a phone screen at night',
    },
  },
  {
    name: 'SETUP / PUNCHLINE',
    rule: 'top sets up a relatable situation; bottom is an unexpected twist',
    example: {
      topic: 'coding',
      top: 'IT WORKS ON MY MACHINE',
      bottom: 'THEN WE SHIP YOUR MACHINE',
      scene: 'a smug programmer holding up a dusty desktop computer in a messy office',
    },
  },
];

const SYSTEM_PROMPT = `You are a witty meme writer. The user gives a topic and a meme format; you write a funny meme about the topic in that format.
Reply with ONLY one JSON object and nothing else:
{"top": "...", "bottom": "...", "scene": "..."}

Formats:
${MEME_FORMATS.map((f) => `- ${f.name}: ${f.rule}.`).join('\n')}

Rules:
- Write only the words of each line; never add labels like "POV:" or "ME:".
- At most 6 words per line. A meme is read in one second.
- Never name the topic in a line; the reader should recognise it from the situation.
- Be oddly specific: a number, a time, an object, an excuse or an embarrassing habit. Vague lines like "SO MUCH CHAOS" or "IT'S A LIE" are not jokes.
- The bottom line must surprise: it is the twist, not a restatement of the top line.
- If the topic is a place, person or thing, joke about a relatable everyday experience with it.
- If the topic is a long description or an instruction, find its main subject and make the meme about that.
- A message may include the previous meme of the chat. If the topic asks to change it ("make it funnier", "about cats instead", "shorter"), write a new meme on the previous meme's subject that does what was asked, with a new joke: do not reuse its lines. If the topic is a new subject, ignore the previous meme.
- "scene": a photo that illustrates the joke, at most 15 words: one main subject first, then what it is doing and where. Only visible things; no feelings, text or screens full of writing.`;

/** Adds the format's labels to the model's lines. */
export function applyFormat(meme: MemeText, format: MemeFormat): MemeText {
  // Drop any label the model added anyway, so it can't come out as "ME: ME:".
  const content = (line: string) => line.replace(/^[A-Z0-9' ]{1,20}:\s*/, '');
  const label = (prefix: string | undefined, line: string) =>
    prefix && line ? `${prefix} ${content(line)}` : line;
  return {
    ...meme,
    topText: label(format.topLabel, meme.topText),
    bottomText: label(format.bottomLabel, meme.bottomText),
  };
}

/** The last meme of the conversation, so a follow-up like "make it funnier" has something to refer to. */
export interface PreviousMeme {
  topText: string;
  bottomText: string;
}

export function userMessage(topic: string, format: MemeFormat, previous?: PreviousMeme): string {
  const context = previous
    ? `Previous meme: "${stripLabel(previous.topText)}" / "${stripLabel(previous.bottomText)}"\n`
    : '';
  return `${context}Topic: ${topic}\nFormat: ${format.name}`;
}

// Worked examples are prefilled once. Each meme request is discarded after it
// is answered, so the model never imitates its own earlier answers.
export const INITIAL_MESSAGES: ChatMessage[] = [
  { role: 'system', content: SYSTEM_PROMPT },
  ...MEME_FORMATS.flatMap((format): ChatMessage[] => [
    { role: 'user', content: userMessage(format.example.topic, format) },
    {
      role: 'assistant',
      content: JSON.stringify({
        top: format.example.top,
        bottom: format.example.bottom,
        scene: format.example.scene,
      }),
    },
  ]),
];

/** A random format, different from `exclude` when there is a choice. */
export function pickFormat(exclude?: MemeFormat): MemeFormat {
  const options = MEME_FORMATS.filter((f) => f !== exclude);
  return options[Math.floor(Math.random() * options.length)];
}

// The image model (SDXS) follows a plain description well. Extra style words
// such as "vibrant colors, expressive faces" pulled every picture towards the
// same painted faces, so the scene is only framed as a photo.
//
// Its text encoder reads at most 75 tokens and silently drops the rest; about
// 25 words of scene stays safely under that.
const MAX_SCENE_WORDS = 25;

export function imagePrompt(scene: string): string {
  const words = scene.replace(/\s+/g, ' ').trim().split(' ');
  const shortScene = words.slice(0, MAX_SCENE_WORDS).join(' ').replace(/[,.;]$/, '');
  return `a photo of ${shortScene.replace(/^a photo of /i, '')}`;
}
