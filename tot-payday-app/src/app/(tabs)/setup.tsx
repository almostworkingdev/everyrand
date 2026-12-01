import { useState } from 'react';
import { View } from 'react-native';

import { formatRand, parseRand } from '@/core/rand';
import { exportBackup, pickBackup, restoreBackup } from '@/backup';
import { ReminderFields, ShiftFields, WhenFields } from '@/forms/fields';
import { useBudget } from '@/state/budget';
import { useNow } from '@/today/parts';
import { Button, Card, Field, Row, Screen, T } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { showToast } from '@/ui/Toast';

export default function Setup() {
  const { c } = useTheme();
  const s = useBudget();
  const now = useNow();
  const l = s.ledger;
  const [payText, setPayText] = useState(l ? String(Math.round(l.settings.usualPay / 100)) : '');
  const [pending, setPending] = useState<string | null>(null); // backup text waiting for confirmation
  const [err, setErr] = useState<string | null>(null);
  if (!l) return <Screen><T>Loading…</T></Screen>;

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <T kind="title">Your pay</T>
        <T kind="muted">Changes apply to this pay straight away.</T>
      </View>
      <Card>
        <Field
          label="Usual take-home pay (R)"
          value={payText}
          onChangeText={setPayText}
          keyboardType="decimal-pad"
          onEndEditing={() => {
            const v = parseRand(payText);
            if (v) s.saveSettings({ ...l.settings, usualPay: v });
            else setPayText(String(Math.round(l.settings.usualPay / 100)));
          }}
        />
        <WhenFields s={l.settings} onChange={(v) => s.saveSettings(v)} now={now} />
      </Card>
      <Card>
        <ShiftFields s={l.settings} onChange={(v) => s.saveSettings(v)} />
      </Card>

      <T kind="title">Reminders</T>
      <Card>
        <ReminderFields p={l.notifPrefs} onChange={(p) => s.saveNotifPrefs(p)} />
      </Card>

      <T kind="title">Backup</T>
      <Card>
        <T kind="muted">Everything stays on this phone. Save a backup file to Google Drive or send it to yourself, so a lost phone doesn&apos;t lose your history.</T>
        <Row style={{ flexWrap: 'wrap' }}>
          <Button title="Export backup" onPress={() => exportBackup().catch(() => showToast("Couldn't make the backup file."))} />
          <Button
            title="Import backup"
            kind="ghost"
            onPress={async () => {
              setErr(null);
              const text = await pickBackup().catch(() => null);
              if (text) setPending(text);
            }}
          />
        </Row>
        {pending ? (
          <Card tone="red">
            <T kind="label">Replace everything on this phone with the backup?</T>
            <T kind="small">Your current pay, spending and goals here are replaced. This can&apos;t be undone.</T>
            <Row>
              <Button
                title="Replace"
                onPress={async () => {
                  try {
                    await restoreBackup(pending);
                    setPending(null);
                    await s.load();
                    showToast('Backup restored');
                  } catch (e) {
                    setErr((e as Error).message);
                    setPending(null);
                  }
                }}
              />
              <Button title="Cancel" kind="quiet" onPress={() => setPending(null)} />
            </Row>
          </Card>
        ) : null}
        {err ? <T kind="small" style={{ color: c.red }}>{err}</T> : null}
      </Card>
      <T kind="small">{`Usual pay ${formatRand(l.settings.usualPay)}. Nothing is sent anywhere.`}</T>
    </Screen>
  );
}
