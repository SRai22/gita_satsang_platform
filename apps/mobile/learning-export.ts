import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

export function removeCachedLearningExport() {
  if (Platform.OS === 'web') return;
  const directory = new Directory(Paths.cache, 'learning-export');
  if (directory.exists) directory.delete();
}

export async function shareLearningActivity(contents: string) {
  if (Platform.OS === 'web' || !(await isAvailableAsync())) return false;

  removeCachedLearningExport();
  // A fresh path keeps a previously granted URI from pointing at a later export.
  const directory = new Directory(Paths.cache, 'learning-export', randomUUID());
  directory.create({ intermediates: true });
  const file = new File(directory, 'satsang-learning-activity.json');
  file.create();
  file.write(contents);
  await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Export learning activity' });
  return true;
}
