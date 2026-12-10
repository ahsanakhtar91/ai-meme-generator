export interface MemeText {
  topText: string;
  bottomText: string;
  /** Description of the picture to feed the image model. */
  scene: string;
}

/** Longest line, in words, that still reads well on a meme. */
export const MAX_LINE_WORDS = 7;

// A format label at the start of a line: "NOBODY:", "POV:", "ALSO ME AT 3AM:".
const LABEL = /^[A-Z0-9' ]{1,20}:\s*/i;
export const stripLabel = (line: string) => line.replace(LABEL, '');

const words = (text: string) => text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
/** Words in a line, not counting its format label. */
const wordCount = (line: string) => stripLabel(line).split(/\s+/).filter(Boolean).length;

/**
 * True when the caption adds nothing beyond the user's own words, e.g. prompt
 * "coffee break" giving "COFFEE BREAK / COFFEE".
 */
export function isEchoOfPrompt(meme: MemeText, userPrompt: string): boolean {
  const promptWords = new Set(words(userPrompt));
  const captionWords = words(`${stripLabel(meme.topText)} ${stripLabel(meme.bottomText)}`);
  return captionWords.every((word) => promptWords.has(word));
}

/** True when either line is too long to read at a glance on the image. */
export function isTooLong(meme: MemeText): boolean {
  return wordCount(meme.topText) > MAX_LINE_WORDS || wordCount(meme.bottomText) > MAX_LINE_WORDS;
}

/** Total caption length in words; used to pick the shorter of two attempts. */
export function captionLength(meme: MemeText): number {
  return wordCount(meme.topText) + wordCount(meme.bottomText);
}

// Small words that two lines share without saying the same thing.
const FILLER = new Set(
  'a an the is are am was be i you your my me it its to of in on at for and but so this that will'.split(' ')
);
const contentWords = (line: string) => words(stripLabel(line)).filter((word) => !FILLER.has(word));

/** Share of `line`'s words that also appear in `other`, labels ignored. */
function overlap(line: string, other: string): number {
  const lineWords = words(stripLabel(line));
  if (lineWords.length === 0) return 0;
  const otherWords = new Set(words(stripLabel(other)));
  return lineWords.filter((word) => otherWords.has(word)).length / lineWords.length;
}

/**
 * True when the punchline mostly restates the setup, e.g. "MONDAY MORNING IS
 * BRIGHT / MONDAY MORNING IS JUST AN ALARM". Only content words count, so a
 * deliberate parallel like "YOUR CAT IS A PET / YOUR CAT IS A LANDLORD" passes.
 */
export function repeatsItself(meme: MemeText): boolean {
  const [shorter, longer] = [contentWords(meme.topText), contentWords(meme.bottomText)].sort(
    (a, b) => a.length - b.length
  );
  if (shorter.length < 2) return false;
  const shared = shorter.filter((word) => longer.includes(word)).length;
  return shared / shorter.length >= 0.6;
}

/**
 * True when a follow-up ("make it funnier") reuses a line of the meme it was
 * asked to improve, instead of writing a new joke.
 */
export function copiesPrevious(meme: MemeText, previous?: { topText: string; bottomText: string }): boolean {
  if (!previous) return false;
  return [meme.topText, meme.bottomText].some(
    (line) => overlap(line, previous.topText) >= 0.8 || overlap(line, previous.bottomText) >= 0.8
  );
}

/**
 * How badly a caption fails, from 0 (no problem found) up: it echoes the
 * prompt, copies the previous meme, repeats its own setup, or is too long.
 * Used to retry a bad caption and to keep the better of two attempts.
 */
export function captionFlaw(
  meme: MemeText,
  userPrompt: string,
  previous?: { topText: string; bottomText: string }
): number {
  if (isEchoOfPrompt(meme, userPrompt)) return 4;
  if (copiesPrevious(meme, previous)) return 3;
  if (repeatsItself(meme)) return 2;
  if (isTooLong(meme)) return 1;
  return 0;
}

// Words a punchline often starts with: a good place to split one long line.
const BREAK_WORDS = ['BUT', 'WHEN', 'THEN', 'AND', 'WHILE', 'BECAUSE', 'SO'];

/**
 * Splits a caption that landed entirely on one line into top and bottom,
 * preferring punctuation or a word like "BUT" near the middle.
 */
function splitLine(line: string): [string, string] {
  // "NOBODY: ME: ..." or "EXPECTATION: ... REALITY: ...": split before the second label.
  const secondLabel = line
    .slice(1)
    .search(/\s(?:ALSO ME|ME|REALITY|THEM|NOBODY)\b[^:]{0,12}:/);
  if (secondLabel >= 0) {
    return [line.slice(0, secondLabel + 1).trim(), line.slice(secondLabel + 1).trim()];
  }

  const tokens = line.split(/\s+/).filter(Boolean);
  const mid = tokens.length / 2;
  let best = Math.ceil(mid);
  let bestScore = Infinity;
  for (let i = 1; i < tokens.length; i++) {
    const breaksAfterPunctuation = /[,.;:!?]$/.test(tokens[i - 1]);
    const breaksBeforeWord = BREAK_WORDS.includes(tokens[i]);
    if (!breaksAfterPunctuation && !breaksBeforeWord) continue;
    const score = Math.abs(i - mid);
    if (score < bestScore && score <= tokens.length / 4) {
      best = i;
      bestScore = score;
    }
  }
  const strip = (s: string) => s.replace(/[,;:]$/, '');
  return [strip(tokens.slice(0, best).join(' ')), tokens.slice(best).join(' ')];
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
 * Parses the LLM reply. Expects a JSON object with `top`, `bottom` and `scene`,
 * and falls back to the older "TOP|BOTTOM" format or plain text, since a small
 * model doesn't always follow the format.
 */
export function parseMemeText(reply: string, userPrompt: string): MemeText {
  const meme = balance(parseRaw(reply));
  // Without a scene, draw the caption itself: the user's text may be a request
  // such as "make it funnier" rather than something to picture.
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
      if (topText || bottomText) {
        return { topText, bottomText, scene };
      }
    } catch {
      // Malformed JSON: pull out the fields individually.
      const field = (name: string) =>
        json[0].match(new RegExp(`"${name}"\\s*:\\s*"?([^"}]*?)"?\\s*(?:,\\s*"|\\})`, 'i'))?.[1];
      const topText = clean(field('top'));
      const bottomText = clean(field('bottom'));
      if (topText || bottomText) {
        return { topText, bottomText, scene: field('scene')?.trim() ?? '' };
      }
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
      bottomText: parts.length > 1 ? clean(parts[parts.length - 1]) : '',
      scene: '',
    };
  }

  return { topText: clean(text), bottomText: '', scene: '' };
}
