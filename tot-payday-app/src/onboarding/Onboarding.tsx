import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { firstCycle, summaryFor, type Ledger } from '@/core/cycles';
import { dayLabel } from '@/core/dates';
import { formatRand, parseRand } from '@/core/rand';
import { DEFAULT_NOTIF_PREFS, type Goal, type NotifPrefs, type OutItem, type PaySettings } from '@/core/types';
import { GoalForm, OutItemForm, ReminderFields, ShiftFields, WhenFields } from '@/forms/fields';
import type { OnboardingDraft } from '@/state/budget';
import { nextPay } from '@/core/cycles';
import { Button, Card, Chip, Field, Money, Row, Screen, T } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const STEPS = ['welcome', 'pay', 'when', 'shift', 'out', 'goal', 'reminders', 'number'] as const;

const OUT_SUGGESTIONS: { label: string; item: Partial<OutItem> }[] = [
  { label: 'Board/rent', item: { name: 'Board' } },
  { label: 'Family', item: { name: 'Money for family' } },
  { label: 'Taxi', item: { name: 'Taxi fare' } },
  { label: 'Stokvel', item: { name: 'Stokvel' } },
  { label: 'Debit orders', item: { name: '', auto: true, schedule: { kind: 'monthly', day: 1 } } },
];
const GOAL_SUGGESTIONS = ['Emergency fund', 'December', 'January school costs'];

function previewDraft(d: OnboardingDraft, now: number) {
  const cycle = firstCycle(d.settings, now, d.settings.usualPay);
  const l: Ledger = { settings: d.settings, notifPrefs: d.notifPrefs, cycles: [cycle], spends: [], extras: [], moves: [], outItems: d.outItems, goals: d.goal ? [d.goal] : [], lateKeys: [] };
  const next = nextPay(l, l.cycles, now);
  return { next, summary: summaryFor(l, cycle, now, next?.landsAt ?? null).summary };
}

export function Onboarding({ now, onFinish }: { now: number; onFinish: (d: OnboardingDraft) => void }) {
  const { c } = useTheme();
  const [step, setStep] = useState(0);
  const [payText, setPayText] = useState('');
  const [settings, setSettings] = useState<PaySettings>({ usualPay: 0, freq: 'monthly', monthDay: 25, weekday: 5, anchor: null, landTime: '15:00', shift: 'before' });
  const [outItems, setOutItems] = useState<OutItem[]>([]);
  const [editing, setEditing] = useState<Partial<OutItem> | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [goalDraft, setGoalDraft] = useState<Partial<Goal> | null>(null);
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>(DEFAULT_NOTIF_PREFS);

  const pay = parseRand(payText);
  const draft: OnboardingDraft = { settings: { ...settings, usualPay: pay ?? 0 }, notifPrefs, outItems, goal };
  const name = STEPS[step];
  const preview = useMemo(() => (name === 'number' ? previewDraft(draft, now) : null), [name, now]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <Screen>
      {step > 0 ? (
        <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${step} of ${STEPS.length - 1}`}>
          {STEPS.slice(1).map((s, i) => (
            <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? c.green : c.line }} />
          ))}
        </View>
      ) : null}

      {name === 'welcome' ? (
        <View style={{ gap: 16, paddingTop: 40 }}>
          <T kind="title" style={{ fontSize: 40, lineHeight: 42 }}>Make it to payday.</T>
          <T kind="muted">Tell the app when you get paid and what goes out first. It shows what you can spend each day until your next pay.</T>
          <Card tone="green">
            <T kind="label">Everything stays on your phone. No bank login, no account.</T>
          </Card>
          <Button title="Get started" onPress={next} />
        </View>
      ) : null}

      {name === 'pay' ? (
        <View style={{ gap: 16 }}>
          <T kind="title">How much do you usually take home each pay?</T>
          <T kind="muted">After tax and deductions. If it changes, you can type the real amount each payday.</T>
          <Field label="Usual take-home pay (R)" value={payText} onChangeText={setPayText} keyboardType="decimal-pad" placeholder="e.g. 14500" autoFocus />
        </View>
      ) : null}

      {name === 'when' ? (
        <View style={{ gap: 16 }}>
          <T kind="title">When do you get paid?</T>
          <WhenFields s={settings} onChange={setSettings} now={now} />
        </View>
      ) : null}

      {name === 'shift' ? (
        <View style={{ gap: 16 }}>
          <T kind="title">Weekends and public holidays</T>
          <T kind="muted">Every workplace does this differently.</T>
          <ShiftFields s={settings} onChange={setSettings} />
        </View>
      ) : null}

      {name === 'out' ? (
        <View style={{ gap: 16 }}>
          <T kind="title">Money that goes out first</T>
          <T kind="muted">Board or rent, money for family, debit orders: anything that leaves before you spend.</T>
          {outItems.map((o) => (
            <Row key={o.id} style={{ justifyContent: 'space-between' }}>
              <T kind="label">{o.name}</T>
              <Row>
                <Money cents={o.amount} />
                <Button title="Remove" kind="quiet" onPress={() => setOutItems(outItems.filter((x) => x.id !== o.id))} />
              </Row>
            </Row>
          ))}
          {editing ? (
            <Card>
              <OutItemForm
                initial={editing}
                onSave={(o) => {
                  setOutItems([...outItems, o]);
                  setEditing(null);
                }}
                onCancel={() => setEditing(null)}
              />
            </Card>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {OUT_SUGGESTIONS.map((s) => (
                <Chip key={s.label} label={`+ ${s.label}`} onPress={() => setEditing(s.item)} />
              ))}
              <Chip label="+ Something else" onPress={() => setEditing({})} />
            </View>
          )}
        </View>
      ) : null}

      {name === 'goal' ? (
        <View style={{ gap: 16 }}>
          <T kind="title">Saving for something?</T>
          <T kind="muted">The app works out how much to put away each pay. You can add more goals later.</T>
          {goal ? (
            <Card tone="green">
              <T kind="label">{goal.name}: {formatRand(goal.target)}</T>
              <Button title="Change" kind="ghost" onPress={() => { setGoalDraft(goal); setGoal(null); }} />
            </Card>
          ) : goalDraft ? (
            <Card>
              <GoalForm initial={goalDraft} now={now} onSave={(g) => { setGoal(g); setGoalDraft(null); }} onCancel={() => setGoalDraft(null)} />
            </Card>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {GOAL_SUGGESTIONS.map((g) => (
                <Chip key={g} label={`+ ${g}`} onPress={() => setGoalDraft({ name: g })} />
              ))}
            </View>
          )}
        </View>
      ) : null}

      {name === 'reminders' ? (
        <View style={{ gap: 16 }}>
          <T kind="title">Reminders</T>
          <T kind="muted">All off. Turn on the ones you want. You can change them later in Setup.</T>
          <ReminderFields p={notifPrefs} onChange={setNotifPrefs} />
        </View>
      ) : null}

      {name === 'number' && preview ? (
        <View style={{ gap: 16, paddingTop: 24 }}>
          <T kind="muted">Your number</T>
          <T kind="title" style={{ fontSize: 34, lineHeight: 38 }}>
            {`You can spend ${formatRand(Math.max(0, preview.summary.safeToday))} a day until ${preview.next ? dayLabel(preview.next.paidOn) : 'payday'}.`}
          </T>
          <T kind="muted">
            {`That's ${formatRand(preview.summary.left)} after ${formatRand(preview.summary.outTotal)} out first${preview.summary.saveTotal ? ` and ${formatRand(preview.summary.saveTotal)} savings` : ''}. It assumes you haven't spent anything since your last pay; add what you have on the Today screen.`}
          </T>
          <Button title="Start" onPress={() => onFinish(draft)} />
        </View>
      ) : null}

      {step > 0 && name !== 'number' ? (
        <Row style={{ justifyContent: 'space-between', paddingTop: 8 }}>
          <Button title="Back" kind="quiet" onPress={back} />
          {name === 'goal' && !goal ? <Button title="Skip" kind="ghost" onPress={next} /> : null}
          {name === 'goal' && !goal ? null : <Button title="Next" onPress={next} disabled={name === 'pay' && !pay} />}
        </Row>
      ) : null}
      {name === 'number' ? <Button title="Back" kind="quiet" onPress={back} /> : null}
    </Screen>
  );
}
