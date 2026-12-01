import { useEffect, useState } from 'react';

import type { UpdateManifest } from '@/core/update';
import { checkForUpdate, downloadAndInstall } from '@/updater';
import { Button, Card, T } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

let checked: Promise<UpdateManifest | null> | null = null; // once per app launch

/** Shows when GitHub has a newer EveryRand. One tap downloads it and opens Android's installer. */
export function UpdateBanner() {
  const { c } = useTheme();
  const [m, setM] = useState<UpdateManifest | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    checked ??= checkForUpdate();
    let live = true;
    checked.then((x) => live && setM(x));
    return () => {
      live = false;
    };
  }, []);

  if (!m) return null;
  return (
    <Card tone="green">
      <T kind="label">{`New version ready: ${m.version}`}</T>
      {m.notes ? <T kind="small">{m.notes}</T> : null}
      {progress !== null && !err ? (
        <T kind="small">{`Downloading ${Math.round(progress * 100)}%…`}</T>
      ) : (
        <Button
          title="Update now"
          onPress={async () => {
            setErr(null);
            setProgress(0);
            try {
              await downloadAndInstall(m, setProgress);
              setProgress(null);
            } catch (e) {
              setErr((e as Error).message || 'Update failed. Try again later.');
            }
          }}
        />
      )}
      {err ? <T kind="small" style={{ color: c.red }}>{err}</T> : null}
      <T kind="small">Your data stays. Android asks you to confirm the install.</T>
    </Card>
  );
}
