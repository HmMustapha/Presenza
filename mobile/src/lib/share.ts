import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

/** Returns a message to show when the platform gives no feedback of its own. */
export async function shareText(message: string): Promise<string | null> {
  await Share.share({ message });
  return null;
}

export async function shareCsv(filename: string, content: string): Promise<void> {
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
}
