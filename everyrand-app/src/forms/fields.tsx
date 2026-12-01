import * as Notifications from 'expo-notifications';
import { useState } from 'react';
import { View } from 'react-native';

import { addDays, dayLabel, toKey, weekday } from '@/core/dates';
import { parseRand } from '@/core/rand';
import type { DateKey, Goal, NotifKind, NotifPrefs, OutItem, PaySettings } from '@/core/types';
import { uid } from '@/state/budget';
import { Button, Chip, Field, Row, T, Toggle } from '@/ui/kit';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIMES = ['00:00', '06:00', '08:00', '09:00', '10:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
const ord = (n: number) => n + (['th', 'st', 'nd', 'rd'][((n % 100) - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
export { ord };

function Chips({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

/** How often, which day, fortnightly anchor, time the money lands. */
export function WhenFields({ s, onChange, now }: { s: PaySettings; onChange: (s: PaySettings) => void; now: number }) {
  const today = toKey(now);
  const recent = [0, 7].map((back) => addDays(today, -(((weekday(today) - s.weekday + 7) % 7) + back)));
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 8 }}>
        <T kind="label">How often</T>
        <Chips>
          <Chip label="Monthly" selected={s.freq === 'monthly'} onPress={() => onChange({ ...s, freq: 'monthly' })} />
          <Chip label="Every second week" selected={s.freq === 'fortnightly'} onPress={() => onChange({ ...s, freq: 'fortnightly', anchor: s.anchor ?? recent[0] })} />
          <Chip label="Weekly" selected={s.freq === 'weekly'} onPress={() => onChange({ ...s, freq: 'weekly' })} />
        </Chips>
      </View>
      {s.freq === 'monthly' ? (
        <View style={{ gap: 8 }}>
          <T kind="label">Pay day</T>
          <Chips>
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <Chip key={d} label={String(d)} selected={s.monthDay === d} onPress={() => onChange({ ...s, monthDay: d })} />
            ))}
            <Chip label="Last day of the month" selected={s.monthDay === 'last'} onPress={() => onChange({ ...s, monthDay: 'last' })} />
          </Chips>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <T kind="label">Pay day</T>
          <Chips>
            {WEEKDAYS.map((w, i) => (
              <Chip
                key={w}
                label={w}
                selected={s.weekday === i}
                onPress={() => onChange({ ...s, weekday: i, anchor: s.freq === 'fortnightly' ? addDays(today, -((weekday(today) - i + 7) % 7)) : s.anchor })}
              />
            ))}
          </Chips>
        </View>
      )}
      {s.freq === 'fortnightly' ? (
        <View style={{ gap: 8 }}>
          <T kind="label">Which was your last payday?</T>
          <Chips>
            {recent.map((k) => (
              <Chip key={k} label={dayLabel(k)} selected={s.anchor === k} onPress={() => onChange({ ...s, anchor: k })} />
            ))}
          </Chips>
        </View>
      ) : null}
      <View style={{ gap: 8 }}>
        <T kind="label">Time the money lands</T>
        <T kind="small">Until then, payday still counts as the old pay.</T>
        <Chips>
          {TIMES.map((t) => (
            <Chip key={t} label={t} selected={s.landTime === t} onPress={() => onChange({ ...s, landTime: t })} />
          ))}
        </Chips>
      </View>
    </View>
  );
}

export function ShiftFields({ s, onChange }: { s: PaySettings; onChange: (s: PaySettings) => void }) {
  const opts: [PaySettings['shift'], string][] = [
    ['before', 'The working day before'],
    ['after', 'The next working day'],
    ['same', 'On the day anyway'],
  ];
  return (
    <View style={{ gap: 8 }}>
      <T kind="label">If payday falls on a weekend or public holiday, I get paid:</T>
      <Chips>
        {opts.map(([v, label]) => (
          <Chip key={v} label={label} selected={s.shift === v} onPress={() => onChange({ ...s, shift: v })} />
        ))}
      </Chips>
    </View>
  );
}

/** Add or edit one out-first item. */
export function OutItemForm({ initial, onSave, onCancel }: { initial?: Partial<OutItem>; onSave: (o: OutItem) => void; onCancel?: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount / 100) : '');
  const [monthly, setMonthly] = useState(initial?.schedule?.kind === 'monthly');
  const [day, setDay] = useState(initial?.schedule?.kind === 'monthly' ? initial.schedule.day : 1);
  const [auto, setAuto] = useState(initial?.auto ?? false);
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    const cents = parseRand(amount);
    if (!name.trim() || !cents) return setErr('Add a name and an amount.');
    onSave({ id: initial?.id ?? uid(), name: name.trim(), amount: cents, schedule: monthly ? { kind: 'monthly', day } : { kind: 'everyPay' }, auto });
  };
  return (
    <View style={{ gap: 12 }}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Board" />
      <Field label="Amount (R)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" error={err} />
      <Chips>
        <Chip label="Every pay" selected={!monthly} onPress={() => setMonthly(false)} />
        <Chip label="Once a month" selected={monthly} onPress={() => setMonthly(true)} />
      </Chips>
      {monthly ? (
        <Chips>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <Chip key={d} label={ord(d)} selected={day === d} onPress={() => setDay(d)} />
          ))}
        </Chips>
      ) : null}
      <Toggle label="It's a debit order" hint="Comes off by itself" value={auto} onChange={setAuto} />
      <Row>
        <Button title="Save" onPress={save} />
        {onCancel ? <Button title="Cancel" kind="quiet" onPress={onCancel} /> : null}
      </Row>
    </View>
  );
}

/** Month-end dates for the next 18 months. */
export function goalDates(now: number): DateKey[] {
  const d = new Date(now);
  return Array.from({ length: 18 }, (_, i) => toKey(new Date(d.getFullYear(), d.getMonth() + i + 1, 0).getTime()));
}

export function GoalForm({ initial, now, onSave, onCancel }: { initial?: Partial<Goal>; now: number; onSave: (g: Goal) => void; onCancel?: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [target, setTarget] = useState(initial?.target ? String(initial.target / 100) : '');
  const [by, setBy] = useState<DateKey | null>(initial?.by ?? null);
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    const cents = parseRand(target);
    if (!name.trim() || !cents || !by) return setErr('Add a name, an amount and a month.');
    onSave({ id: initial?.id ?? uid(), name: name.trim(), target: cents, by });
  };
  return (
    <View style={{ gap: 12 }}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Emergency fund" />
      <Field label="Amount (R)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="0" error={err} />
      <T kind="label">By the end of</T>
      <Chips>
        {goalDates(now).map((k) => (
          <Chip key={k} label={k.slice(0, 4) === toKey(now).slice(0, 4) ? dayLabel(k).slice(-3) : `${dayLabel(k).slice(-3)} ${k.slice(0, 4)}`} selected={by === k} onPress={() => setBy(k)} />
        ))}
      </Chips>
      <Row>
        <Button title="Save" onPress={save} />
        {onCancel ? <Button title="Cancel" kind="quiet" onPress={onCancel} /> : null}
      </Row>
    </View>
  );
}

export const NOTIF_GROUPS: { title: string; items: [NotifKind, string, string][] }[] = [
  {
    title: 'Payday',
    items: [
      ['checkIn', 'Payday check-in', 'When pay is due: "Got paid? How much came in?"'],
      ['saveFirst', 'Save first', 'An hour after pay lands: what to move to savings'],
      ['countdown', 'Payday countdown', '3 days before payday, with your daily amount'],
      ['halfway', 'Halfway check', 'Midday in the middle of the pay: what\'s left'],
    ],
  },
  {
    title: 'Savings',
    items: [
      ['sweep', 'Leftover sweep', '18:00 the day before payday: save what\'s left?'],
      ['savingsNotDone', 'Savings not done', '3 days after payday, if a goal isn\'t moved yet'],
      ['milestones', 'Goal milestones', 'When a goal is halfway and when it\'s reached'],
    ],
  },
  {
    title: 'Spending and bills',
    items: [
      ['morning', 'Morning number', 'Each morning: safe to spend today'],
      ['logReminder', 'Log reminder', 'Each evening: anything to add from today?'],
      ['debitHeadsUp', 'Debit order heads-up', '18:00 the day before a debit order'],
      ['unpaidNudge', 'Unpaid bill nudge', '2 days after payday, if something isn\'t marked paid'],
    ],
  },
];

export function ReminderFields({ p, onChange }: { p: NotifPrefs; onChange: (p: NotifPrefs) => void }) {
  const set = async (k: NotifKind, v: boolean) => {
    if (v && !Object.values(p.on).some(Boolean)) {
      const res = await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }));
      if (!res.granted) return;
    }
    onChange({ ...p, on: { ...p.on, [k]: v } });
  };
  return (
    <View style={{ gap: 16 }}>
      {NOTIF_GROUPS.map((g) => (
        <View key={g.title} style={{ gap: 2 }}>
          <T kind="heading" style={{ fontSize: 17 }}>{g.title}</T>
          {g.items.map(([k, label, hint]) => (
            <View key={k}>
              <Toggle label={label} hint={hint} value={p.on[k]} onChange={(v) => set(k, v)} />
              {k === 'morning' && p.on.morning ? <TimeChips value={p.morningTime} options={['06:00', '07:00', '08:00', '09:00']} onChange={(t) => onChange({ ...p, morningTime: t })} /> : null}
              {k === 'logReminder' && p.on.logReminder ? <TimeChips value={p.logTime} options={['18:00', '19:00', '20:00', '21:00', '22:00']} onChange={(t) => onChange({ ...p, logTime: t })} /> : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function TimeChips({ value, options, onChange }: { value: string; options: string[]; onChange: (t: string) => void }) {
  return (
    <Chips>
      {options.map((t) => (
        <Chip key={t} label={t} selected={value === t} onPress={() => onChange(t)} />
      ))}
    </Chips>
  );
}
