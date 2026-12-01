import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { toKey } from '@/core/dates';
import * as repo from '@/db/repo';

/** Writes a backup file and opens the share sheet. The app uploads nothing itself. */
export async function exportBackup(): Promise<void> {
  const json = await repo.exportAll();
  const file = new File(Paths.cache, `tot-payday-backup-${toKey(Date.now())}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(json);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your backup' });
}

/** Lets the user pick a backup file. Returns its text, or null if they cancelled. */
export async function pickBackup(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  return new File(res.assets[0].uri).text();
}

/** Replaces all data with the backup. Throws with a readable message if the file is wrong. */
export async function restoreBackup(json: string): Promise<void> {
  try {
    await repo.importAll(json);
  } catch (e) {
    throw new Error(e instanceof SyntaxError ? 'This file is not a Tot Payday backup.' : (e as Error).message);
  }
}
