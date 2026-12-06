export interface MemeText {
  topText: string;
  bottomText: string;
  /** Description of the picture to feed the image model. */
  scene: string;
}

const clean = (text: unknown) =>
  typeof text === 'string' ? text.replace(/["|]/g, '').trim().toUpperCase() : '';

/**
 * Parses the LLM reply. Expects a JSON object with `top`, `bottom` and `scene`,
 * and falls back to the older "TOP|BOTTOM" format or plain text, since a small
 * model doesn't always follow the format.
 */
export function parseMemeText(reply: string, userPrompt: string): MemeText {
  const json = reply.match(/\{[\s\S]*\}/);
  if (json) {
    try {
      const parsed = JSON.parse(json[0]);
      const topText = clean(parsed.top);
      const bottomText = clean(parsed.bottom);
      const scene = typeof parsed.scene === 'string' ? parsed.scene.trim() : '';
      if (topText || bottomText) {
        return { topText, bottomText, scene: scene || userPrompt };
      }
    } catch {
      // Malformed JSON: pull out the fields individually.
      const field = (name: string) =>
        json[0].match(new RegExp(`"${name}"\\s*:\\s*"?([^"}]*?)"?\\s*(?:,\\s*"|\\})`, 'i'))?.[1];
      const topText = clean(field('top'));
      const bottomText = clean(field('bottom'));
      if (topText || bottomText) {
        return { topText, bottomText, scene: field('scene')?.trim() || userPrompt };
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
      scene: userPrompt,
    };
  }

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > 6) {
    const half = Math.ceil(words.length / 2);
    return {
      topText: clean(words.slice(0, half).join(' ')),
      bottomText: clean(words.slice(half).join(' ')),
      scene: userPrompt,
    };
  }
  return { topText: clean(text), bottomText: '', scene: userPrompt };
}
