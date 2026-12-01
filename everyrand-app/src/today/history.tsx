import { useState } from 'react';
import { View } from 'react-native';

import { dayLabel, toKey } from '@/core/dates';
import { pastPays, whereItWent } from '@/core/insights';
import { formatRand, parseRand } from '@/core/rand';
import { CATEGORIES, type Category, type Cycle, type Spend } from '@/core/types';
import { Button, Card, Chip, Field, Row, T } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/** Spending per category this pay, biggest first, as bars. */
export function WhereItWent({ spends, start, now }: { spends: Spend[]; start: number; now: number }) {
  const { c } = useTheme();
  const rows = whereItWent(spends, start, now);
  if (rows.length === 0) return null;
  return (
    <Card>
      <T kind="heading">Where it went</T>
      {rows.map((r) => (
        <View key={r.category} style={{ gap: 4 }} accessibilityLabel={`${r.category} ${formatRand(r.amount)}, ${Math.round(r.share * 100)} percent`}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T kind="label">{r.category}</T>
            <T>{`${formatRand(r.amount)}  ·  ${Math.round(r.share * 100)}%`}</T>
          </Row>
          <View style={{ height: 8, borderRadius: 99, backgroundColor: c.line, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(2, r.share * 100)}%`, height: '100%', backgroundColor: c.green }} />
          </View>
        </View>
      ))}
    </Card>
  );
}

/** Finished pays: what was left when the next pay landed. */
export function PastPaysCard({ cycles }: { cycles: Cycle[] }) {
  const { c } = useTheme();
  const rows = pastPays(cycles).slice(0, 12);
  if (rows.length === 0) return null;
  return (
    <Card>
      <T kind="heading">Past pays</T>
      {rows.map((p) => (
        <Row key={p.payKey} style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8 }}>
          <View>
            <T kind="label">{`Paid ${dayLabel(toKey(p.start))}`}</T>
            <T kind="small">{`${formatRand(p.payIn)} came in`}</T>
          </View>
          <T kind="label" style={{ color: p.ok ? c.green : c.red }}>{p.ok ? `${formatRand(p.left)} left ✓` : `${formatRand(-p.left)} short`}</T>
        </Row>
      ))}
    </Card>
  );
}

/** Change a spend's amount or category. */
export function SpendEditor({ spend, onSave, onDelete, onCancel }: { spend: Spend; onSave: (amount: number, category: Category) => void; onDelete: () => void; onCancel: () => void }) {
  const [text, setText] = useState(String(spend.amount / 100));
  const [cat, setCat] = useState<Category>(spend.category);
  const [err, setErr] = useState<string | null>(null);
  return (
    <View style={{ gap: 10, paddingTop: 8 }}>
      <Field label="Amount (R)" value={text} onChangeText={setText} keyboardType="decimal-pad" error={err} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CATEGORIES.map((k) => (
          <Chip key={k} label={k} selected={cat === k} onPress={() => setCat(k)} />
        ))}
      </View>
      <Row style={{ flexWrap: 'wrap' }}>
        <Button
          title="Save"
          onPress={() => {
            const v = parseRand(text);
            if (!v) return setErr('Type an amount above zero.');
            onSave(v, cat);
          }}
        />
        <Button title="Delete" kind="ghost" onPress={onDelete} />
        <Button title="Cancel" kind="quiet" onPress={onCancel} />
      </Row>
    </View>
  );
}
