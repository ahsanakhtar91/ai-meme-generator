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

// At most 2 lines per caption, shrinking the font to fit, so the text never
// covers more than the top and bottom of the picture.
const FIT = { numberOfLines: 2, adjustsFontSizeToFit: true, minimumFontScale: 0.4 } as const;

/** A square meme: the picture with the classic white captions at top and bottom. */
export default function MemeCanvas({ size, uri, topText, bottomText, ref, children }: MemeCanvasProps) {
  const fontSize = Math.round(size * 0.08);
  const textStyle = { fontSize, lineHeight: Math.round(fontSize * 1.15) };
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
      {!!topText && (
        <Text style={[styles.caption, styles.top, textStyle]} {...FIT}>
          {topText}
        </Text>
      )}
      {!!bottomText && (
        <Text style={[styles.caption, styles.bottom, textStyle]} {...FIT}>
          {bottomText}
        </Text>
      )}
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
    paddingHorizontal: 12,
    paddingVertical: 6,
    textAlign: 'center',
    color: '#FFFFFF',
    fontWeight: '900',
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  top: {
    top: 0,
  },
  bottom: {
    bottom: 0,
  },
});
