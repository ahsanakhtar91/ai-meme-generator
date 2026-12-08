import type { MemeCanvasHandle } from '../components/MemeCanvas';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Asset, requestPermissionsAsync } from 'expo-media-library';

/**
 * Renders the meme view (picture plus captions) to a PNG file. The captions
 * are drawn as text over the image, so the stored picture alone has none.
 */
function captureMeme(view: MemeCanvasHandle): Promise<string> {
  return captureRef(view, { format: 'png', result: 'tmpfile' });
}

export class PhotosPermissionError extends Error {}

export async function saveMemeToPhotos(view: MemeCanvasHandle) {
  const permission = await requestPermissionsAsync(true);
  if (!permission.granted) throw new PhotosPermissionError('No permission to add photos');
  await Asset.create(await captureMeme(view));
}

export async function shareMeme(view: MemeCanvasHandle) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(await captureMeme(view), {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle: 'Share meme',
  });
}
