import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';

import { isNewer, parseManifest, type UpdateManifest } from '@/core/update';

/** The newest release's manifest, written by the GitHub Actions build. Leave '' for a Play Store build (Play updates apps itself). */
export const UPDATE_MANIFEST_URL = 'https://github.com/almostworkingdev/everyrand/releases/latest/download/latest.json';

/** Newer build on GitHub for this phone, or null (none, offline, not Android, or updates turned off). */
export async function checkForUpdate(): Promise<UpdateManifest | null> {
  if (Platform.OS !== 'android' || !UPDATE_MANIFEST_URL) return null;
  try {
    const res = await fetch(`${UPDATE_MANIFEST_URL}?t=${Date.now()}`);
    if (!res.ok) return null;
    const m = parseManifest(await res.json());
    const current = Constants.expoConfig?.android?.versionCode ?? 0;
    return m && isNewer(m, current) ? m : null;
  } catch {
    return null;
  }
}

/** Downloads the APK, checks it matches the manifest, then opens Android's installer (the user taps Install). Data is kept. */
export async function downloadAndInstall(m: UpdateManifest, onProgress: (fraction: number) => void): Promise<void> {
  const file = new File(Paths.cache, 'everyrand-update.apk');
  if (file.exists) file.delete();
  await File.downloadFileAsync(m.apk.url, file, { onProgress: (p) => p.totalBytes && onProgress(p.bytesWritten / p.totalBytes) });
  if ((await file.digest('SHA-256')) !== m.apk.sha256) {
    file.delete();
    throw new Error('The download was damaged. Try again.');
  }
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: file.contentUri,
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
    type: 'application/vnd.android.package-archive',
  });
}
