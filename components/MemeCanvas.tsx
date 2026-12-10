import { type ComponentRef, type ReactNode, type Ref } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import ColorPalette from '../colors';

export type MemeCanvasHandle = ComponentRef<typeof View>;

interface MemeCanvasProps {
  size: number;
  uri?: string;
  topText?: string;
  bottomText?: string;
  /** The view to capture when saving or sharing: the picture with its captions. */
  ref?: Ref<MemeCanvasHandle>;
  /** Drawn under the captions instead of the picture, e.g. a loading placeholder. */
  children?: ReactNode;
}

const MAX_LINES = 2;
const PADDING_X = 12;
// Average width of a bold uppercase letter, and of a space, as a share of the
// font size. Slightly generous, so the estimate errs towards a smaller font.
const LETTER_WIDTH = 0.66;
const SPACE_WIDTH = 0.3;

/** Number of lines `text` wraps to, word by word, at this font size. */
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
    // A single word wider than the line would be broken mid-word.
    if (wordWidth > width) return Infinity;
  }
  return lines;
}

/**
 * The largest font size, up to `max`, at which the caption fits in 2 lines.
 * Computed here rather than left to the platform: `adjustsFontSizeToFit`
 * behaves differently on Android (no `minimumFontScale`, and a fixed line
 * height does not shrink with it), which cut long captions off with "...".
 */
export function captionFontSize(text: string, max: number, width: number): number {
  const min = Math.max(10, Math.floor(max * 0.4));
  for (let size = max; size > min; size--) {
    if (wrappedLines(text.toUpperCase(), size, width) <= MAX_LINES) return size;
  }
  return min;
}

// Still let the platform shrink the text, in case a font is wider than estimated.
const FIT = { numberOfLines: MAX_LINES, adjustsFontSizeToFit: true, minimumFontScale: 0.5 } as const;

function Caption({ text, size, style }: { text: string; size: number; style: object }) {
  const fontSize = captionFontSize(text, Math.round(size * 0.08), size - PADDING_X * 2);
  return (
    <Text style={[styles.caption, style, { fontSize, lineHeight: Math.round(fontSize * 1.15) }]} {...FIT}>
      {text}
    </Text>
  );
}

/** A square meme: the picture with the classic white captions at top and bottom. */
export default function MemeCanvas({ size, uri, topText, bottomText, ref, children }: MemeCanvasProps) {
  const caption = [topText, bottomText].filter(Boolean).join(' / ');

  return (
    <View
      ref={ref}
      // Keep this view in the native hierarchy so it can be captured.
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
