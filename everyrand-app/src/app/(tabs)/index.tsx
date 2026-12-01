import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { DAY, dayLabel, daysBetween, toKey } from '@/core/dates';
import { formatRand } from '@/core/rand';
import { useBudget } from '@/state/budget';
import { todayView } from '@/state/view';
import { Afford, AmountAsk, PayTrack, useNow } from '@/today/parts';
import { QuickAdd } from '@/today/QuickAdd';
import { UpdateBanner } from '@/today/UpdateBanner';
import { PastPaysCard, SpendEditor, WhereItWent } from '@/today/history';
import { Button, Card, Chip, Money, Row, Screen, T } from '@/ui/kit';
import { fonts, useTheme } from '@/ui/theme';
import { showToast } from '@/ui/Toast';
import { milestoneFor, notifyMilestone } from '@/notify';

export default function Today() {
  const { c } = useTheme();
  const now = useNow();
  const s = useBudget();
  const [ask, setAsk] = useState<null | 'early' | 'extra'>(null);
  const [editingSpend, setEditingSpend] = useState<string | null>(null);
  const [showAfford, setShowAfford] = useState(false);
  const [sweepGoal, setSweepGoal] = useState<string | null>(null);

  useFocusEffect(useCallback(() => void useBudget.getState().refresh(), []));

  const l = s.ledger;
  const v = l ? todayView(l, s.outPaid, now) : null;
  if (!l || !v) return <Screen><T>Loading…</T></Screen>;

  const { summary, next, cycle, late } = v;
  const set = l.settings;
  const daysTo = next ? daysBetween(toKey(now), next.paidOn) : 0;
  const when = late ? 'Pay is late' : daysTo <= 0 ? `Payday today at ${set.landTime}` : daysTo === 1 ? `Payday tomorrow at ${set.landTime}` : `Payday in ${daysTo} days`;
  const over = summary.safeToday < 0;
  const pending = v.plans.filter((p) => p.plan > 0 && p.moved === null);
  const pendingTotal = pending.reduce((a, p) => a + p.plan, 0);
  const sweepOpen = !!next && next.landsAt - now <= 36 * 3600_000 && summary.left > 0 && l.goals.length > 0;
  const spends = l.spends.filter((x) => x.at >= cycle.start && x.at <= now).sort((a, b) => b.at - a.at);
  const canEarly = !late && !!next && cycle.payConfirmed && next.landsAt - now < 4 * DAY;
  const canLate = !cycle.payConfirmed && now - cycle.start < 3 * DAY && l.cycles.length > 1;

  return (
    <Screen>
      <UpdateBanner />
      {s.flags.todayTip !== '1' ? (
        <Card tone="green">
          <T kind="label">Type an amount, tap what it was for.</T>
          <T kind="small">The big number is what you can spend today and still make it to payday.</T>
          <Button title="Got it" kind="ghost" onPress={() => s.setFlag('todayTip', '1')} />
        </Card>
      ) : null}

      <View style={{ gap: 4 }}>
        <T kind="label" style={{ fontSize: 16 }}>
          {when}
          {next && !late ? <Text style={{ fontFamily: fonts.body, color: c.muted }}>{`  ·  ${dayLabel(next.paidOn)}, ${set.landTime}`}</Text> : null}
        </T>
        {next?.reason ? <T kind="small">{`${dayLabel(next.key)} is ${next.reason}, so pay comes ${set.shift === 'before' ? 'the working day before' : 'the next working day'}.`}</T> : null}
      </View>

      <View style={{ gap: 2 }}>
        <Text accessibilityLabel={`${formatRand(Math.abs(summary.safeToday))} ${over ? 'over today' : 'safe to spend today'}`} style={{ fontFamily: fonts.display, fontSize: 72, lineHeight: 76, color: over ? c.red : c.ink, fontVariant: ['tabular-nums'] }}>
          {formatRand(Math.abs(summary.safeToday))}
        </Text>
        <T kind="muted">{over ? "over today. Tomorrow's amount gets smaller." : 'safe to spend today'}</T>
      </View>

      <PayTrack start={cycle.start} end={next?.landsAt ?? null} now={now} endLabel={next ? `Next ${dayLabel(next.paidOn)}` : 'Waiting'} />
      <T kind="small">
        <Text style={{ fontFamily: fonts.bodyBold, color: c.ink }}>{formatRand(summary.left)}</Text>
        {` left of ${formatRand(summary.spendingMoney)} spending money · ${summary.daysToCover} day${summary.daysToCover === 1 ? '' : 's'} to cover`}
      </T>

      {!cycle.payConfirmed && !late ? (
        <Card tone="green">
          <T kind="label">Got paid? How much came in?</T>
          <AmountAsk label="Pay that came in (R)" initial={cycle.payIn} cta="Got paid" onSubmit={(v2) => s.gotPaid(v2)} />
          {canLate ? <Button title="Not paid yet?" kind="quiet" onPress={() => s.notPaidYet()} /> : null}
        </Card>
      ) : null}

      {late ? (
        <Card tone="red">
          <T><Text style={{ fontFamily: fonts.bodyBold }}>Waiting for pay.</Text> Until it lands, today counts as the last day of this pay.</T>
          <AmountAsk label="Pay that came in (R)" initial={set.usualPay} cta="Got paid" onSubmit={(v2) => s.gotPaid(v2)} />
        </Card>
      ) : null}

      {pendingTotal > 0 && cycle.payConfirmed ? (
        <Card tone="amber">
          <T><Text style={{ fontFamily: fonts.bodyBold }}>{`Save first: move ${formatRand(pendingTotal)} to savings.`}</Text> {"It comes off your spending money when you tap Done."}</T>
          <Button title="See goals" kind="ghost" onPress={() => router.navigate('/goals')} />
        </Card>
      ) : null}

      {sweepOpen ? (
        <Card tone="green">
          <T kind="label">{`${formatRand(summary.left)} left before payday. Save it?`}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {l.goals.map((g) => (
              <Chip key={g.id} label={g.name} selected={sweepGoal === g.id} onPress={() => setSweepGoal(g.id)} />
            ))}
          </View>
          <Button
            title={`Save ${formatRand(summary.left)}`}
            disabled={!sweepGoal}
            onPress={async () => {
              const goal = l.goals.find((g) => g.id === sweepGoal);
              const r = sweepGoal ? await s.sweep(sweepGoal) : null;
              if (!r || !goal) return;
              const m = milestoneFor(goal, r.before, r.after);
              showToast(m ?? `Saved ${formatRand(r.after - r.before)} to ${goal.name}`);
              if (m) notifyMilestone(l, goal, m);
            }}
          />
        </Card>
      ) : null}

      <QuickAdd onAdd={s.addSpend} onUndo={(id) => s.deleteSpend(id)} />

      {showAfford ? (
        <Afford summary={summary} nextPaidOn={next?.paidOn ?? null} nextSpendingMoney={v.nextSpendingMoney} normalDaily={v.normalDaily} now={now} onBought={(a, k) => { s.addSpend(a, k); showToast(`Added ${formatRand(a)} ${k}`); setShowAfford(false); }} />
      ) : (
        <Button title="Can I afford it?" kind="ghost" onPress={() => setShowAfford(true)} />
      )}

      <Row style={{ alignItems: 'baseline' }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 30, color: c.ink }}>{v.streak}</Text>
        <T kind="muted">pay cycles in a row without running out</T>
      </Row>

      <WhereItWent spends={l.spends} start={cycle.start} now={now} />

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="heading">This pay</T>
          <T kind="small">{`${formatRand(summary.spent)} spent`}</T>
        </Row>
        {spends.length === 0 ? <T kind="small">Nothing spent yet this pay.</T> : <T kind="small">Tap one to change or delete it.</T>}
        {spends.map((x) => (
          <View key={x.id} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Change ${x.category} ${formatRand(x.amount)}`} onPress={() => setEditingSpend(editingSpend === x.id ? null : x.id)}>
              <Row>
                <View style={{ flex: 1 }}>
                  <T kind="label">{x.category}</T>
                  <T kind="small">{toKey(x.at) === toKey(now) ? 'Today' : dayLabel(toKey(x.at))}</T>
                </View>
                <Money cents={x.amount} />
              </Row>
            </Pressable>
            {editingSpend === x.id ? (
              <SpendEditor
                spend={x}
                onSave={(a, k) => {
                  s.editSpend(x.id, a, k);
                  setEditingSpend(null);
                }}
                onDelete={() => {
                  s.deleteSpend(x.id);
                  setEditingSpend(null);
                }}
                onCancel={() => setEditingSpend(null)}
              />
            ) : null}
          </View>
        ))}
      </Card>

      <PastPaysCard cycles={l.cycles} />

      {ask === 'extra' ? (
        <Card>
          <AmountAsk label="Extra money in (R)" cta="Add" onCancel={() => setAsk(null)} onSubmit={(v2) => { s.addExtra(v2); setAsk(null); showToast(`Added ${formatRand(v2)} to this pay`); }} />
        </Card>
      ) : ask === 'early' ? (
        <Card>
          <AmountAsk label="Pay that came in (R)" initial={set.usualPay} cta="Got paid" onCancel={() => setAsk(null)} onSubmit={(v2) => { s.gotPaid(v2); setAsk(null); }} />
        </Card>
      ) : (
        <Row style={{ flexWrap: 'wrap' }}>
          <Button title="Extra money in" kind="ghost" onPress={() => setAsk('extra')} />
          {canEarly ? <Button title="Got paid early" kind="ghost" onPress={() => setAsk('early')} /> : null}
        </Row>
      )}
    </Screen>
  );
}
