import { type ComponentRef, type ReactNode, type Ref } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import ColorPalette from '../colors';

export type MemeCanvasHandle = ComponentRef<typeof View>;

interface MemeCanvasProps {
  size: number;
  uri?: string;
  topText?: string;
  bottomText?: string;
  /** Points at the view that gets captured on save and share, captions included. */
  ref?: Ref<MemeCanvasHandle>;
  /** Drawn under the captions instead of the picture, e.g. a loading placeholder. */
  children?: ReactNode;
}

const MAX_LINES = 2;
const PADDING_X = 12;
// Average glyph widths as a fraction of font size, for bold uppercase. Kept a
// little generous so any error lands on the smaller-font side.
const LETTER_WIDTH = 0.66;
const SPACE_WIDTH = 0.3;

function wrappedLines(text: string, fontSize: number, width: number): number {
  let lines = 1;
  let lineWidth = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const wordWidth = word.length * LETTER_WIDTH * fontSize;
    const next = lineWidth === 0 ? wordWidth : lineWidth + SPACE_WIDTH * fontSize + wordWidth;
    if (next <= width || lineWidth === 0) {
      lineWidth = next;
    } else {
      lines++;
      lineWidth = wordWidth;
    }
    // A word wider than the line would break mid-word: treat it as not fitting.
    if (wordWidth > width) return Infinity;
  }
  return lines;
}

/**
 * Largest font size, up to `max`, that fits the caption in two lines. We can't
 * lean on `adjustsFontSizeToFit` alone: Android ignores `minimumFontScale` and
 * doesn't shrink a fixed line height, so long captions got cut off with "…".
 */
export function captionFontSize(text: string, max: number, width: number): number {
  const min = Math.max(10, Math.floor(max * 0.4));
  for (let size = max; size > min; size--) {
    if (wrappedLines(text.toUpperCase(), size, width) <= MAX_LINES) return size;
  }
  return min;
}

// Belt and braces, in case the real glyphs run wider than the estimate.
const FIT = { numberOfLines: MAX_LINES, adjustsFontSizeToFit: true, minimumFontScale: 0.5 } as const;

function Caption({ text, size, style }: { text: string; size: number; style: object }) {
  const fontSize = captionFontSize(text, Math.round(size * 0.08), size - PADDING_X * 2);
  return (
    <Text style={[styles.caption, style, { fontSize, lineHeight: Math.round(fontSize * 1.15) }]} {...FIT}>
      {text}
    </Text>
  );
}

export default function MemeCanvas({ size, uri, topText, bottomText, ref, children }: MemeCanvasProps) {
  const caption = [topText, bottomText].filter(Boolean).join(' / ');

  return (
    <View
      ref={ref}
      // Android would otherwise flatten it away, and there'd be nothing to capture.
      collapsable={false}
      style={[styles.canvas, { width: size, height: size }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={caption ? `Meme: ${caption}` : 'Meme'}
    >
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : children}
      {!!topText && <Caption text={topText} size={size} style={styles.top} />}
      {!!bottomText && <Caption text={bottomText} size={size} style={styles.bottom} />}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    backgroundColor: ColorPalette.surfaceRaised,
    overflow: 'hidden',
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: PADDING_X,
    paddingVertical: 6,
    textAlign: 'center',
    color: '#FFFFFF',
    fontWeight: '900',
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    // Android adds extra space above and below text by default.
    includeFontPadding: false,
  },
  top: {
    top: 0,
  },
  bottom: {
    bottom: 0,
  },
});
