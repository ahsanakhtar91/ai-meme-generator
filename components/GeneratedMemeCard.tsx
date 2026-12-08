import { memo, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import ColorPalette, { Radius } from '../colors';
import type { MemeMessage } from '../store/conversations';
import { PhotosPermissionError, saveMemeToPhotos, shareMeme } from '../utils/shareMeme';
import { memeImageUri } from '../utils/storage';
import GenerationIndicator from './GenerationIndicator';
import IconButton from './IconButton';
import {
  DownloadIcon,
  EditIcon,
  RegenerateIcon,
  ShareIcon,
  VariationIcon,
} from './icons';
import ImagePlaceholder from './ImagePlaceholder';
import MemeCanvas, { type MemeCanvasHandle } from './MemeCanvas';

export type GenerationPhase = 'caption' | 'image';

export const GENERATION_STATUS: Record<GenerationPhase, string> = {
  caption: 'Writing the caption…',
  image: 'Drawing the picture…',
};

interface PendingMemeCardProps {
  size: number;
  phase: GenerationPhase;
  topText?: string;
  bottomText?: string;
}

/** A meme still being made: a placeholder picture, with the caption once it is written. */
export function PendingMemeCard({ size, phase, topText, bottomText }: PendingMemeCardProps) {
  return (
    <View style={styles.card}>
      <View style={[styles.frame, { width: size, height: size }]}>
        <MemeCanvas size={size} topText={topText} bottomText={bottomText}>
          <ImagePlaceholder />
        </MemeCanvas>
      </View>
      <View style={styles.status}>
        <GenerationIndicator label={GENERATION_STATUS[phase]} />
      </View>
    </View>
  );
}

interface GeneratedMemeCardProps {
  message: MemeMessage;
  size: number;
  /** Disables the actions that need the models: they are busy or still loading. */
  modelsBusy: boolean;
  onRegenerate: (message: MemeMessage) => void;
  onVariation: (message: MemeMessage) => void;
  onEditCaption: (message: MemeMessage) => void;
  onNotify: (text: string) => void;
}

function GeneratedMemeCard({
  message,
  size,
  modelsBusy,
  onRegenerate,
  onVariation,
  onEditCaption,
  onNotify,
}: GeneratedMemeCardProps) {
  const canvasRef = useRef<MemeCanvasHandle>(null);
  const [exporting, setExporting] = useState(false);
  const uri = useMemo(() => memeImageUri(message.imageFile), [message.imageFile]);

  const exportMeme = async (action: 'save' | 'share') => {
    if (!canvasRef.current || exporting) return;
    setExporting(true);
    try {
      if (action === 'save') {
        await saveMemeToPhotos(canvasRef.current);
        onNotify('Saved to Photos');
      } else {
        await shareMeme(canvasRef.current);
      }
    } catch (e) {
      console.warn(`Could not ${action} meme`, e);
      onNotify(
        e instanceof PhotosPermissionError
          ? 'Allow photo access in Settings to save memes'
          : action === 'save'
            ? 'Could not save the meme'
            : 'Could not share the meme'
      );
    } finally {
      setExporting(false);
    }
  };

  const iconColor = ColorPalette.textSecondary;
  return (
    <View style={styles.card}>
      <View style={[styles.frame, { width: size, height: size }]}>
        <MemeCanvas
          ref={canvasRef}
          size={size}
          uri={uri}
          topText={message.topText}
          bottomText={message.bottomText}
        />
      </View>
      <View style={styles.actions}>
        <IconButton label="Regenerate meme" onPress={() => onRegenerate(message)} disabled={modelsBusy} size={38}>
          <RegenerateIcon color={iconColor} size={18} />
        </IconButton>
        <IconButton label="Edit caption" onPress={() => onEditCaption(message)} size={38}>
          <EditIcon color={iconColor} size={18} />
        </IconButton>
        <IconButton
          label="New picture, same caption"
          onPress={() => onVariation(message)}
          disabled={modelsBusy}
          size={38}
        >
          <VariationIcon color={iconColor} size={18} />
        </IconButton>
        <View style={styles.spacer} />
        <IconButton label="Save to Photos" onPress={() => exportMeme('save')} disabled={exporting} size={38}>
          <DownloadIcon color={iconColor} size={18} />
        </IconButton>
        <IconButton label="Share meme" onPress={() => exportMeme('share')} disabled={exporting} size={38}>
          <ShareIcon color={iconColor} size={18} />
        </IconButton>
      </View>
    </View>
  );
}

export default memo(GeneratedMemeCard);

const styles = StyleSheet.create({
  card: {
    alignSelf: 'flex-start',
  },
  frame: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ColorPalette.border,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginLeft: -6,
    marginRight: -6,
  },
  spacer: {
    flex: 1,
  },
  status: {
    marginTop: 12,
    marginLeft: 2,
  },
});
