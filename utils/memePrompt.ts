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
  /**
   * Worked answers. A small model copies the style of its examples closely, so
   * these are the funniest, most specific lines we can write: each follows the
   * rules in the system prompt (at most 7 words a line, the topic never named,
   * no colons, which would read as a label) and ends on a real twist.
   */
  examples: MemeExample[];
}

export interface MemeExample {
  topic: string;
  top: string;
  bottom: string;
  scene: string;
}

export const MEME_FORMATS: MemeFormat[] = [
  {
    name: 'EXPECTATION / REALITY',
    rule: 'top is what you hope will happen; bottom is the disappointing truth',
    topLabel: 'EXPECTATION:',
    bottomLabel: 'REALITY:',
    examples: [
      {
        topic: 'working from home',
        top: 'FOCUSED DEEP WORK ALL DAY',
        bottom: 'REORGANIZED THE SPICE RACK TWICE',
        scene: 'a person in pajamas arranging spice jars in a sunny kitchen',
      },
      {
        topic: 'getting fit',
        top: 'SIX PACK BY SUMMER',
        bottom: 'ONE PACK OF CHEESE PUFFS',
        scene: 'a person on a couch hugging a giant bag of cheese puffs',
      },
    ],
  },
  {
    name: 'POV',
    rule: 'top is a relatable situation, written to "you"; bottom is the painful consequence',
    topLabel: 'POV:',
    examples: [
      {
        topic: 'group projects',
        top: 'YOU WROTE ALL 40 SLIDES',
        bottom: 'KEVIN PRESENTS THEM LIKE HIS THESIS',
        scene: 'a confident student presenting slides while an exhausted classmate watches',
      },
      {
        topic: 'online shopping',
        top: 'YOU ONLY NEED A PHONE CHARGER',
        bottom: 'CART TOTAL $214, STILL NO CHARGER',
        scene: 'a person at a laptop surrounded by a pile of delivery boxes',
      },
    ],
  },
  {
    name: 'ME / ALSO ME',
    rule: 'top is a good intention; bottom is you doing the exact opposite',
    topLabel: 'ME:',
    bottomLabel: 'ALSO ME:',
    examples: [
      {
        topic: 'sleep',
        top: 'BED BY 10, NO PHONE',
        bottom: '3AM, LEARNING HOW SUBMARINES WORK',
        scene: 'a wide awake person in bed at night lit by a phone screen',
      },
      {
        topic: 'saving money',
        top: 'NOT SPENDING A PENNY THIS MONTH',
        bottom: "$7 COFFEE BECAUSE IT'S TUESDAY",
        scene: 'a smiling person holding a fancy iced coffee outside a cafe',
      },
    ],
  },
  {
    name: 'SETUP / PUNCHLINE',
    rule: 'top sets up a relatable situation; bottom is an unexpected twist',
    examples: [
      {
        topic: 'coding',
        top: 'IT WORKS ON MY MACHINE',
        bottom: 'THEN WE SHIP YOUR MACHINE',
        scene: 'a smug programmer holding up a dusty desktop computer in a messy office',
      },
      {
        topic: 'video calls',
        top: 'QUICK CALL, FIVE MINUTES TOPS',
        bottom: 'HOUR TWO, STILL TALKING ON MUTE',
        scene: 'a tired office worker talking to a laptop in a dim room',
      },
    ],
  },
];

/** A worked follow-up: asked to improve a meme, the answer is a new joke, not the old lines. */
const FOLLOW_UP_EXAMPLE = {
  format: 'SETUP / PUNCHLINE',
  previous: { topText: 'FRESH START THIS WEEK', bottomText: 'SAME OLD MESS BY TUESDAY' },
  topic: 'make it funnier',
  top: 'NEW WEEK, NEW ME',
  bottom: 'OLD ME CALLED IN SICK',
  scene: 'a person hiding under a blanket in bed while an alarm clock rings',
};

const SYSTEM_PROMPT = `You are a witty meme writer. The user gives a topic and a meme format; you write a funny meme about the topic in that format.
Reply with ONLY one JSON object and nothing else:
{"top": "...", "bottom": "...", "scene": "..."}

Formats:
${MEME_FORMATS.map((f) => `- ${f.name}: ${f.rule}.`).join('\n')}

Rules:
- Write only the words of each line; never add labels like "POV:" or "ME:".
- At most 7 words per line. A meme is read in one second.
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

const exampleTurn = (request: string, example: Omit<MemeExample, 'topic'>): ChatMessage[] => [
  { role: 'user', content: request },
  {
    role: 'assistant',
    content: JSON.stringify({ top: example.top, bottom: example.bottom, scene: example.scene }),
  },
];

// Worked examples are prefilled once, when the model loads, so their length
// does not slow down each meme. Each meme request is discarded after it is
// answered, so the model never imitates its own earlier answers. The formats
// take turns, so no single format always comes last.
const followUpFormat = MEME_FORMATS.find((f) => f.name === FOLLOW_UP_EXAMPLE.format)!;
export const INITIAL_MESSAGES: ChatMessage[] = [
  { role: 'system', content: SYSTEM_PROMPT },
  ...MEME_FORMATS.flatMap((format) => exampleTurn(userMessage(format.examples[0].topic, format), format.examples[0])),
  ...exampleTurn(
    userMessage(FOLLOW_UP_EXAMPLE.topic, followUpFormat, FOLLOW_UP_EXAMPLE.previous),
    FOLLOW_UP_EXAMPLE
  ),
  ...MEME_FORMATS.flatMap((format) =>
    format.examples.slice(1).flatMap((example) => exampleTurn(userMessage(example.topic, format), example))
  ),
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
