import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { newId } from './id';

/**
 * Lets the user pick an image and copies it into the app's own storage, so
 * the reference survives even if the original is removed from the gallery.
 * Returns a persistent URI or null when cancelled.
 */
export async function pickAndStoreImage(options: { square?: boolean } = {}): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.85,
    allowsEditing: !!options.square,
    aspect: options.square ? [1, 1] : undefined,
    base64: Platform.OS === 'web',
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  if (Platform.OS === 'web') {
    // Browser blob URLs die with the tab; a data URI persists in the database.
    if (asset.base64) return `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`;
    return asset.uri;
  }

  const dir = new Directory(Paths.document, 'images');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = (asset.fileName?.split('.').pop() || asset.uri.split('.').pop() || 'jpg').toLowerCase().slice(0, 5);
  const dest = new File(dir, `${newId()}.${ext}`);
  new File(asset.uri).copy(dest);
  return dest.uri;
}

/** Best-effort removal of images the app copied into its storage. */
export function deleteStoredImages(uris: (string | null | undefined)[]): void {
  if (Platform.OS === 'web') return;
  for (const uri of uris) {
    if (!uri || !uri.startsWith(Paths.document.uri)) continue;
    try {
      const f = new File(uri);
      if (f.exists) f.delete();
    } catch {
      // A missing file is not worth interrupting the user for.
    }
  }
}
