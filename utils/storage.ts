import { Directory, File, Paths } from 'expo-file-system';
import type { ImageBuffer } from 'react-native-executorch/cv';
import { encodePng } from './png';

// Generated images live in the documents folder, which iOS never clears (the
// cache folder can be purged), so saved conversations keep their pictures.
// Only the file name is stored: the app container's absolute path can change
// between installs and updates.
const memesDirectory = () => new Directory(Paths.document, 'memes');
const conversationsFile = () => new File(Paths.document, 'conversations.json');

/** Encodes the image as PNG, stores it and returns its file name. */
export async function saveMemeImage(image: ImageBuffer): Promise<string> {
  const directory = memesDirectory();
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const name = `meme-${Date.now()}.png`;
  await new File(directory, name).write(encodePng(image));
  return name;
}

export function memeImageUri(name: string): string {
  return new File(memesDirectory(), name).uri;
}

export function deleteMemeImage(name: string) {
  try {
    const file = new File(memesDirectory(), name);
    if (file.exists) file.delete();
  } catch (e) {
    console.warn('Could not delete meme image', name, e);
  }
}

export async function loadConversations<T>(): Promise<T[]> {
  try {
    const file = conversationsFile();
    if (!file.exists) return [];
    const data = JSON.parse(await file.text());
    return Array.isArray(data) ? data : [];
  } catch (e) {
    console.warn('Could not load conversations', e);
    return [];
  }
}

export async function saveConversations(conversations: unknown[]) {
  try {
    await conversationsFile().write(JSON.stringify(conversations));
  } catch (e) {
    console.warn('Could not save conversations', e);
  }
}
