import { memo, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import ColorPalette, { Radius } from '../colors';
import type { MemeMessage } from '../store/conversations';
import type { GenerationPhase } from '../hooks/useMemeGeneration';
import { PhotosPermissionError, saveMemeToPhotos, shareMeme } from '../utils/shareMeme';
import { memeImageUri } from '../utils/storage';
import GenerationIndicator, { GENERATION_LABEL } from './GenerationIndicator';
import IconButton from './IconButton';
import { DownloadIcon, EditIcon, RegenerateIcon, ShareIcon, VariationIcon } from './icons';
import ImagePlaceholder from './ImagePlaceholder';
import MemeCanvas, { type MemeCanvasHandle } from './MemeCanvas';

const ACTION_SIZE = 38;
const ACTION_ICON_SIZE = 18;

type ExportAction = 'save' | 'share';

const EXPORT_ERROR: Record<ExportAction, string> = {
  save: 'Could not save the meme',
  share: 'Could not share the meme',
};

interface PendingMemeCardProps {
  size: number;
  phase: GenerationPhase;
  topText?: string;
  bottomText?: string;
}

/** Placeholder picture, with the caption filled in as soon as it's written. */
export function PendingMemeCard({ size, phase, topText, bottomText }: PendingMemeCardProps) {
  return (
    <View style={styles.card}>
      <View style={[styles.frame, { width: size, height: size }]}>
        <MemeCanvas size={size} topText={topText} bottomText={bottomText}>
          <ImagePlaceholder />
        </MemeCanvas>
      </View>
      <View style={styles.status}>
        <GenerationIndicator label={GENERATION_LABEL[phase]} />
      </View>
    </View>
  );
}

interface GeneratedMemeCardProps {
  message: MemeMessage;
  size: number;
  /** Disables the actions that need the models. */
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

  const exportMeme = async (action: ExportAction) => {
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
      const denied = e instanceof PhotosPermissionError;
      onNotify(denied ? 'Allow photo access in Settings to save memes' : EXPORT_ERROR[action]);
    } finally {
      setExporting(false);
    }
  };

  const icon = { color: ColorPalette.textSecondary, size: ACTION_ICON_SIZE };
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
        <IconButton
          label="Regenerate meme"
          onPress={() => onRegenerate(message)}
          disabled={modelsBusy}
          size={ACTION_SIZE}
        >
          <RegenerateIcon {...icon} />
        </IconButton>
        <IconButton label="Edit caption" onPress={() => onEditCaption(message)} size={ACTION_SIZE}>
          <EditIcon {...icon} />
        </IconButton>
        <IconButton
          label="New picture, same caption"
          onPress={() => onVariation(message)}
          disabled={modelsBusy}
          size={ACTION_SIZE}
        >
          <VariationIcon {...icon} />
        </IconButton>
        <View style={styles.spacer} />
        <IconButton label="Save to Photos" onPress={() => exportMeme('save')} disabled={exporting} size={ACTION_SIZE}>
          <DownloadIcon {...icon} />
        </IconButton>
        <IconButton label="Share meme" onPress={() => exportMeme('share')} disabled={exporting} size={ACTION_SIZE}>
          <ShareIcon {...icon} />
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
