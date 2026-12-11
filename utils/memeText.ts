export interface MemeText {
  topText: string;
  bottomText: string;
  /** What the picture should show; fed to the image model. */
  scene: string;
}

export type Caption = Pick<MemeText, 'topText' | 'bottomText'>;

/** Longest line, in words, that still reads at a glance. */
export const MAX_LINE_WORDS = 7;

// "NOBODY:", "POV:", "ALSO ME AT 3AM:"
const LABEL = /^[A-Z0-9' ]{1,20}:\s*/i;
export const stripLabel = (line: string) => line.replace(LABEL, '');

const words = (text: string) => text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
const wordCount = (line: string) => stripLabel(line).split(/\s+/).filter(Boolean).length;

/** Prompt "coffee break" answered with "COFFEE BREAK / COFFEE". */
export function isEchoOfPrompt(meme: MemeText, userPrompt: string): boolean {
  const promptWords = new Set(words(userPrompt));
  const captionWords = words(`${stripLabel(meme.topText)} ${stripLabel(meme.bottomText)}`);
  return captionWords.every((word) => promptWords.has(word));
}

export function isTooLong(meme: MemeText): boolean {
  return wordCount(meme.topText) > MAX_LINE_WORDS || wordCount(meme.bottomText) > MAX_LINE_WORDS;
}

export function captionLength(meme: MemeText): number {
  return wordCount(meme.topText) + wordCount(meme.bottomText);
}

// Words two lines can share without saying the same thing.
const FILLER = new Set(
  'a an the is are am was be i you your my me it its to of in on at for and but so this that will'.split(' ')
);
const contentWords = (line: string) => words(stripLabel(line)).filter((word) => !FILLER.has(word));

/** Share of `line`'s words that also appear in `other`. */
function overlap(line: string, other: string): number {
  const lineWords = words(stripLabel(line));
  if (lineWords.length === 0) return 0;
  const otherWords = new Set(words(stripLabel(other)));
  return lineWords.filter((word) => otherWords.has(word)).length / lineWords.length;
}

/**
 * The punchline restates the setup: "MONDAY MORNING IS BRIGHT / MONDAY MORNING
 * IS JUST AN ALARM". Filler words are ignored so a deliberate parallel such as
 * "YOUR CAT IS A PET / YOUR CAT IS A LANDLORD" still passes.
 */
export function repeatsItself(meme: MemeText): boolean {
  const [shorter, longer] = [contentWords(meme.topText), contentWords(meme.bottomText)].sort(
    (a, b) => a.length - b.length
  );
  if (shorter.length < 2) return false;
  const shared = shorter.filter((word) => longer.includes(word)).length;
  return shared / shorter.length >= 0.6;
}

/** A follow-up ("make it funnier") that recycles a line instead of writing a new joke. */
export function copiesPrevious(meme: MemeText, previous?: Caption): boolean {
  if (!previous) return false;
  return [meme.topText, meme.bottomText].some(
    (line) => overlap(line, previous.topText) >= 0.8 || overlap(line, previous.bottomText) >= 0.8
  );
}

/**
 * Severity of the worst problem found, 0 for none. The ordering matters: when
 * both attempts are flawed, the engine keeps the one with the lower score.
 */
export function captionFlaw(meme: MemeText, userPrompt: string, previous?: Caption): number {
  if (isEchoOfPrompt(meme, userPrompt)) return 4;
  if (copiesPrevious(meme, previous)) return 3;
  if (repeatsItself(meme)) return 2;
  if (isTooLong(meme)) return 1;
  return 0;
}

// Punchlines tend to start here, which makes them natural split points.
const BREAK_WORDS = ['BUT', 'WHEN', 'THEN', 'AND', 'WHILE', 'BECAUSE', 'SO'];

/** Splits a one-line caption into top and bottom, near the middle. */
function splitLine(line: string): [string, string] {
  // "EXPECTATION: ... REALITY: ..." splits right before the second label.
  const secondLabel = line.slice(1).search(/\s(?:ALSO ME|ME|REALITY|THEM|NOBODY)\b[^:]{0,12}:/);
  if (secondLabel >= 0) {
    return [line.slice(0, secondLabel + 1).trim(), line.slice(secondLabel + 1).trim()];
  }

  const tokens = line.split(/\s+/).filter(Boolean);
  const mid = tokens.length / 2;
  let best = Math.ceil(mid);
  let bestDistance = Infinity;
  for (let i = 1; i < tokens.length; i++) {
    const afterPunctuation = /[,.;:!?]$/.test(tokens[i - 1]);
    const beforeBreakWord = BREAK_WORDS.includes(tokens[i]);
    if (!afterPunctuation && !beforeBreakWord) continue;
    const distance = Math.abs(i - mid);
    if (distance < bestDistance && distance <= tokens.length / 4) {
      best = i;
      bestDistance = distance;
    }
  }
  const trimTrailing = (s: string) => s.replace(/[,;:]$/, '');
  return [trimTrailing(tokens.slice(0, best).join(' ')), tokens.slice(best).join(' ')];
}

function balance(meme: MemeText): MemeText {
  const { topText, bottomText } = meme;
  if (bottomText || wordCount(topText) <= 4) return meme;
  const [top, bottom] = splitLine(topText);
  return { ...meme, topText: top, bottomText: bottom };
}

const clean = (text: unknown) =>
  typeof text === 'string' ? text.replace(/["|]/g, '').replace(/\s+/g, ' ').trim().toUpperCase() : '';

/**
 * Reads the model's reply. We ask for JSON, but a 2B model doesn't always
 * deliver, so this degrades through malformed JSON, "TOP|BOTTOM" and plain text.
 */
export function parseMemeText(reply: string, userPrompt: string): MemeText {
  const meme = balance(parseRaw(reply));
  // No scene: picture the caption. The prompt itself may be an instruction
  // like "make it funnier", which makes a poor image.
  const caption = `${stripLabel(meme.topText)} ${stripLabel(meme.bottomText)}`.trim().toLowerCase();
  return { ...meme, scene: meme.scene || caption || userPrompt };
}

function parseRaw(reply: string): MemeText {
  const json = reply.match(/\{[\s\S]*\}/);
  if (json) {
    try {
      const parsed = JSON.parse(json[0]);
      const topText = clean(parsed.top);
      const bottomText = clean(parsed.bottom);
      const scene = typeof parsed.scene === 'string' ? parsed.scene.trim() : '';
      if (topText || bottomText) return { topText, bottomText, scene };
    } catch {
      const field = (name: string) =>
        json[0].match(new RegExp(`"${name}"\\s*:\\s*"?([^"}]*?)"?\\s*(?:,\\s*"|\\})`, 'i'))?.[1];
      const topText = clean(field('top'));
      const bottomText = clean(field('bottom'));
      if (topText || bottomText) return { topText, bottomText, scene: field('scene')?.trim() ?? '' };
    }
  }

  const text = reply.replace(/[{}]/g, '').trim();
  if (text.includes('|')) {
    const parts = text
      .split('|')
      .map((part) => part.trim())
      .filter(Boolean);
    return {
      topText: clean(parts[0]),
      bottomText: parts.length > 1 ? clean(parts.at(-1)) : '',
      scene: '',
    };
  }

  return { topText: clean(text), bottomText: '', scene: '' };
}
