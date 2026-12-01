import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { canIAfford } from '@/core/afford';
import { dayLabel, shortDate, toKey } from '@/core/dates';
import type { CycleSummary } from '@/core/money';
import { formatRand, parseRand } from '@/core/rand';
import { CATEGORIES, type Category, type DateKey } from '@/core/types';
import { Button, Card, Chip, Field, Row, T } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/** Re-renders every minute so day counts and payday stay current. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function PayTrack({ start, end, now, endLabel }: { start: number; end: number | null; now: number; endLabel: string }) {
  const { c } = useTheme();
  const pct = end ? Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100)) : 100;
  return (
    <View accessibilityLabel={`${Math.round(pct)}% of the way to payday`} style={{ gap: 6 }}>
      <View style={{ height: 10, borderRadius: 99, backgroundColor: c.line, justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, borderRadius: 99, backgroundColor: c.green }} />
        <View style={{ position: 'absolute', left: `${pct}%`, marginLeft: -9, width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: c.green, backgroundColor: c.surface }} />
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <T kind="small">Paid {dayLabel(toKey(start))}</T>
        <T kind="small">{endLabel}</T>
      </Row>
    </View>
  );
}

/** A small "type an amount, press a button" form. */
export function AmountAsk({ label, initial, cta, onSubmit, onCancel }: { label: string; initial?: number; cta: string; onSubmit: (cents: number) => void; onCancel?: () => void }) {
  const [text, setText] = useState(initial ? String(Math.round(initial / 100)) : '');
  const [err, setErr] = useState<string | null>(null);
  return (
    <View style={{ gap: 10 }}>
      <Field label={label} value={text} onChangeText={setText} keyboardType="decimal-pad" placeholder="0" error={err} />
      <Row>
        <Button
          title={cta}
          onPress={() => {
            const v = parseRand(text);
            if (!v) return setErr('Type an amount above zero.');
            onSubmit(v);
          }}
        />
        {onCancel ? <Button title="Cancel" kind="quiet" onPress={onCancel} /> : null}
      </Row>
    </View>
  );
}

export function Afford({ summary, nextPaidOn, nextSpendingMoney, normalDaily, now, onBought }: {
  summary: CycleSummary;
  nextPaidOn: DateKey | null;
  nextSpendingMoney: number;
  normalDaily: number;
  now: number;
  onBought: (amount: number, category: Category) => void;
}) {
  const { c } = useTheme();
  const [text, setText] = useState('');
  const [picking, setPicking] = useState(false);
  const price = parseRand(text);
  const v = price ? canIAfford(price, summary, { nextPaidOn, nextSpendingMoney, normalDaily, today: toKey(now) }) : null;
  const until = nextPaidOn ? dayLabel(nextPaidOn) : 'payday';
  let title = '';
  let body = '';
  if (v?.answer === 'yes') {
    title = 'Yes';
    body = `You'll still have ${formatRand(v.leftToday)} left for today.`;
  } else if (v?.answer === 'yesBut') {
    title = 'Yes, but';
    body = `Your daily amount goes from ${formatRand(v.rateBefore)} to ${formatRand(v.rateAfter)} until ${until}.`;
  } else if (v?.answer === 'no') {
    title = 'No';
    body = `You'd be ${formatRand(v.short)} short. ` + (v.fitsAfter ? `After payday on ${dayLabel(v.fitsAfter)} it fits.` : `Put aside ${formatRand(v.setAsidePerDay ?? 0)} a day and you can buy it by ${shortDate(v.byDate ?? toKey(now))}.`);
  }
  return (
    <Card>
      <T kind="heading">Can I afford it?</T>
      <Field label="Price (R)" value={text} onChangeText={(t) => { setText(t); setPicking(false); }} keyboardType="decimal-pad" placeholder="e.g. 450" />
      {v ? (
        <Card tone={v.answer === 'yes' ? 'green' : v.answer === 'yesBut' ? 'amber' : 'red'}>
          <T kind="heading" style={{ color: v.answer === 'yes' ? c.green : v.answer === 'yesBut' ? c.amber : c.red }}>{title}</T>
          <T>{body}</T>
          {v.answer !== 'no' && price ? (
            picking ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {CATEGORIES.map((k) => (
                  <Chip key={k} label={k} onPress={() => { onBought(price, k); setText(''); setPicking(false); }} />
                ))}
              </View>
            ) : (
              <Button title="Bought it" kind="ghost" onPress={() => setPicking(true)} />
            )
          ) : null}
        </Card>
      ) : (
        <T kind="small">Money that goes out first never counts as available. Savings count once you&apos;ve moved them.</T>
      )}
    </Card>
  );
}
