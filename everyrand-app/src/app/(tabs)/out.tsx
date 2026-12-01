import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { perPay } from '@/core/money';
import { formatRand } from '@/core/rand';
import type { OutItem } from '@/core/types';
import { OutItemForm, ord } from '@/forms/fields';
import { useBudget } from '@/state/budget';
import { todayView } from '@/state/view';
import { useNow } from '@/today/parts';
import { Button, Card, Money, Row, Screen, T } from '@/ui/kit';
import { fonts, useTheme } from '@/ui/theme';

export default function OutFirst() {
  const { c } = useTheme();
  const now = useNow();
  const s = useBudget();
  const [editing, setEditing] = useState<Partial<OutItem> | null>(null);
  const l = s.ledger;
  const v = l ? todayView(l, s.outPaid, now) : null;
  if (!l || !v) return <Screen><T>Loading…</T></Screen>;
  const sm = v.summary;
  const incoming = sm.spendingMoney + sm.outTotal + sm.saveTotal;

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <T kind="title">Money that goes out first</T>
        <T kind="muted">Board, family, debit orders and anything else that leaves before you spend.</T>
      </View>
      <Card tone="green">
        <T style={{ fontVariant: ['tabular-nums'] }}>
          {`${formatRand(incoming)} this pay − ${formatRand(sm.outTotal)} out first − ${formatRand(sm.saveTotal)} savings = `}
          <Text style={{ fontFamily: fonts.bodyBold }}>{`${formatRand(sm.spendingMoney)} to spend`}</Text>
        </T>
      </Card>
      <Card>
        {l.outItems.length === 0 ? <T kind="small">Nothing added yet. Add rent or board, money for family, and your debit orders.</T> : null}
        {l.outItems.map((o) => {
          const paid = v.paidOutIds.includes(o.id);
          const each = perPay(o, l.settings.freq);
          return (
            <Row key={o.id} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8 }}>
              <Pressable style={{ flex: 1 }} onPress={() => setEditing(o)} accessibilityRole="button" accessibilityLabel={`Edit ${o.name}`}>
                <T kind="label">{o.name}</T>
                <T kind="small">
                  {o.schedule.kind === 'monthly' ? `Monthly on the ${ord(o.schedule.day)}` : 'Every pay'}
                  {each !== o.amount ? ` · ${formatRand(each)} a pay` : ''}
                </T>
              </Pressable>
              <Money cents={o.amount} />
              {o.auto ? (
                <T kind="small">Debit order</T>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => s.toggleOutPaid(o.id)}
                  style={{ borderRadius: 99, paddingVertical: 5, paddingHorizontal: 10, backgroundColor: paid ? c.greenSoft : c.bg, borderWidth: 1, borderColor: paid ? 'transparent' : c.line }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: paid ? c.green : c.ink }}>{paid ? 'Paid ✓' : 'Mark paid'}</Text>
                </Pressable>
              )}
            </Row>
          );
        })}
      </Card>
      {editing ? (
        <Card>
          <T kind="heading">{editing.id ? 'Edit' : 'Add one'}</T>
          <OutItemForm
            initial={editing}
            onSave={(o) => {
              s.upsertOutItem(o);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
          {editing.id ? (
            <Button
              title="Delete"
              kind="quiet"
              onPress={() => {
                s.deleteOutItem(editing.id!);
                setEditing(null);
              }}
            />
          ) : null}
        </Card>
      ) : (
        <Button title="Add one" kind="ghost" onPress={() => setEditing({})} />
      )}
    </Screen>
  );
}
